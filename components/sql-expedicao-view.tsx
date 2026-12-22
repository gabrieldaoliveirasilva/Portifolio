"use client";

// Consulta 2 do Projeto SQL: Histórico de Expedição da malha Linehaul (hub de origem).
// Versão condensada e anonimizada de uma consulta de produção: tabelas, hub e agências sanitizados.
// Os portes M, G, Bulky e 200+ repetem o padrão mostrado para P/PP, por isso aparecem só como comentário.
import { useState } from "react";
import type { CSSProperties } from "react";
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";

const ACCENT = "#2563eb";

export const sqlExpedicao = String.raw`-- =============================================================================
-- CONSULTA 2: Histórico de Expedição · Linehaul de origem
-- Dialeto: Trino / Presto
-- Objetivo: uma linha por viagem com status, horários planejado x realizado,
--           tempo de expedição e volume por embalagem, porte e transbordo.
-- Versão do portfólio: condensada e anonimizada (tabelas, hub e agências).
-- Os portes M, G, Bulky e 200+ repetem o padrão mostrado para P/PP.
-- =============================================================================

WITH
-- 1. Parâmetros: "hoje" e "agora" no fuso da operação, calculados uma única vez
params AS (
  SELECT CAST(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE)      AS hoje,
         CAST(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS TIMESTAMP) AS agora
),

-- 2. Grão TO: normaliza chaves e textos e classifica porte e embalagem uma única vez
to_summary AS (
  SELECT
    t.*,
    CASE
      WHEN porte IN ('P', 'PP', 'P/PP')                           OR (porte IS NULL AND pacotes <= 30)  THEN 'P_PP'
      WHEN porte IN ('M', 'MEDIO', 'MÉDIO')                       OR (porte IS NULL AND pacotes <= 50)  THEN 'M'
      WHEN porte IN ('G', 'GRANDE')                               OR (porte IS NULL AND pacotes <= 100) THEN 'G'
      WHEN porte IN ('BULKY', 'ULTRA BULKY', 'ULTRA_BULKY', 'UB') OR (porte IS NULL AND pacotes <= 200) THEN 'BULKY'
      WHEN porte IN ('>200', 'MAIS 200', 'MAIS DE 200', '+200')   OR (porte IS NULL AND pacotes > 200)  THEN 'MAIS_200'
    END AS faixa,
    CASE
      WHEN embalagem LIKE '%saca%' THEN 'SACA'
      WHEN embalagem LIKE '%scuttle%' OR embalagem LIKE '%pallet%' OR embalagem LIKE '%palete%' THEN 'SCUTTLE_PALLET'
    END AS tipo_embalagem
  FROM (
    SELECT
      TRIM(UPPER(lh_trip_ro))                            AS trip_key,
      COALESCE(NULLIF(TRIM(to_number), ''), shipment_id) AS to_number,
      LOWER(TRIM(MAX(pack_name)))                        AS embalagem,
      UPPER(TRIM(MAX(dimension_cluster)))                AS porte,
      -- O indicador de transbordo chega em vários formatos ('1', 'true', 'sim'...)
      MAX(CASE WHEN LOWER(TRIM(CAST(is_planned_transshipment_next AS VARCHAR)))
                    IN ('1', 'true', 't', 'yes', 'y', 'sim', 's') THEN 1 ELSE 0 END) AS transbordo,
      COUNT(DISTINCT shipment_id)                        AS pacotes
    FROM logistics_dw.fct_shipment_linehaul_manifest
    WHERE TRIM(lh_trip_ro) NOT IN ('', '-', 'null', 'NULL')
    GROUP BY 1, 2
  ) t
),

-- 3. Grão viagem: pivota TOs e pacotes por embalagem, porte e transbordo em uma leitura
volume_viagem AS (
  SELECT
    trip_key                                                        AS trip_key_vol,
    COUNT_IF(tipo_embalagem = 'SACA' AND transbordo = 0)            AS tos_sacas_direto,
    COUNT_IF(tipo_embalagem = 'SACA' AND transbordo = 1)            AS tos_sacas_transbordo,
    SUM(IF(tipo_embalagem = 'SACA' AND transbordo = 0, pacotes, 0)) AS pacotes_sacas_direto,
    SUM(IF(tipo_embalagem = 'SACA' AND transbordo = 1, pacotes, 0)) AS pacotes_sacas_transbordo,
    -- SCUTTLE_PALLET: mesmo padrão
    COUNT_IF(faixa = 'P_PP' AND transbordo = 0)                     AS tos_p_pp_direto,
    COUNT_IF(faixa = 'P_PP' AND transbordo = 1)                     AS tos_p_pp_transbordo,
    SUM(IF(faixa = 'P_PP' AND transbordo = 0, pacotes, 0))          AS pacotes_p_pp_direto,
    SUM(IF(faixa = 'P_PP' AND transbordo = 1, pacotes, 0))          AS pacotes_p_pp_transbordo,
    -- M, G, BULKY e MAIS_200: mesmo padrão
    COUNT_IF(faixa IS NOT NULL)                                     AS tos_com_porte
  FROM to_summary
  GROUP BY trip_key
),

-- 4. Eventos da viagem: mantém só a versão mais recente do agendamento
eventos AS (
  SELECT *
  FROM (
    SELECT
      TRIM(UPPER(trip_number))                           AS trip_key,
      TRY_CAST(start_station_std_datestamp AS TIMESTAMP) AS std_origem,
      TRY_CAST(start_station_ata_datestamp AS TIMESTAMP) AS ata_origem,
      TRY_CAST(start_station_atd_datestamp AS TIMESTAMP) AS atd_origem,
      TRY_CAST(end_station_sta_datestamp AS TIMESTAMP)   AS sta_destino,
      TRY_CAST(end_station_ata_datestamp AS TIMESTAMP)   AS ata_destino,
      ROW_NUMBER() OVER (
        PARTITION BY trip_number
        ORDER BY schedule_version DESC, mtime DESC, ctime DESC
      ) AS rn
    FROM logistics_dw.dim_linehaul_trip_events
  )
  WHERE rn = 1
),

-- 5. Marcos na estação: deslacre mais recente e primeiro início de carregamento
marcos_estacao AS (
  SELECT
    TRIM(UPPER(trip_number))                      AS trip_key,
    MAX(TRY_CAST(unseal_datestamp AS TIMESTAMP))  AS deslacre,
    MIN(TRY_CAST(loading_datestamp AS TIMESTAMP)) AS inicio_carregamento
  FROM logistics_dw.fct_linehaul_trip_station
  GROUP BY 1
),

-- 6. Base de viagens do hub: janela móvel, prioridade entre fontes e leitura de JSON
base AS (
  SELECT
    v.trip_number,
    TRIM(UPPER(v.trip_number))                         AS trip_key,
    v.dest_station_code                                AS destino,
    v.used_vehicle                                     AS veiculo,
    CASE WHEN v.trip_status_group = 'Completed' THEN 'FECHADA' ELSE 'ABERTA' END AS status_agrupado,
    v.loaded_orders                                    AS pacotes_total,
    v.loaded_to                                        AS tos_total,
    -- Volume planejado vem em JSON; TRY_CAST evita quebra com '' ou decimal
    CAST(TRY_CAST(json_extract_scalar(v.volumetry_details, '$.loaded_to_saca')     AS DOUBLE) AS BIGINT) AS tos_saca_plan,
    CAST(TRY_CAST(json_extract_scalar(v.volumetry_details, '$.loaded_orders_saca') AS DOUBLE) AS BIGINT) AS pacotes_saca_plan,
    -- scuttle, pallet e others: mesmo padrão
    TRY_CAST(v.orig_sta AS TIMESTAMP)                                  AS chegada_plan_origem,
    COALESCE(e.std_origem, TRY_CAST(v.orig_std AS TIMESTAMP))          AS partida_plan_origem,   -- evento tem prioridade
    COALESCE(TRY_CAST(v.orig_ata AS TIMESTAMP), e.ata_origem)          AS chegada_real_origem,
    COALESCE(TRY_CAST(v.orig_atd AS TIMESTAMP), e.atd_origem)          AS partida_real_origem,
    m.inicio_carregamento,
    COALESCE(TRY_CAST(COALESCE(v.dest_sta_edited, v.dest_sta) AS TIMESTAMP), e.sta_destino) AS chegada_plan_destino,
    COALESCE(TRY_CAST(v.dest_ata AS TIMESTAMP), e.ata_destino)         AS chegada_real_destino,
    COALESCE(m.deslacre, TRY_CAST(v.dest_unseal_time AS TIMESTAMP))    AS deslacre
  FROM analytics_ops.vw_linehaul_trip_rt v
  CROSS JOIN params p
  LEFT JOIN eventos e        ON TRIM(UPPER(v.trip_number)) = e.trip_key
  LEFT JOIN marcos_estacao m ON TRIM(UPPER(v.trip_number)) = m.trip_key
  WHERE v.orig_station_code = 'HUB-ORIGEM-01'
    -- Janela: 65 dias para trás e 14 à frente em qualquer uma das datas de origem
    AND (   TRY(DATE(v.orig_sta))                   BETWEEN p.hoje - INTERVAL '65' DAY AND p.hoje + INTERVAL '14' DAY
         OR DATE(TRY_CAST(v.orig_std AS TIMESTAMP)) BETWEEN p.hoje - INTERVAL '65' DAY AND p.hoje + INTERVAL '14' DAY
         OR DATE(TRY_CAST(v.orig_atd AS TIMESTAMP)) BETWEEN p.hoje - INTERVAL '65' DAY AND p.hoje + INTERVAL '14' DAY)
    -- Fora do escopo: transferência interna, viagem sem transportadora e status descartados
    AND COALESCE(v.used_agency, '')    <> 'TRANSFERENCIA_INTERNA'
    AND COALESCE(v.planned_agency, '') <> 'TRANSFERENCIA_INTERNA'
    AND NULLIF(TRIM(v.used_agency), '') IS NOT NULL
    AND COALESCE(v.trip_status_group, '') NOT IN ('Cancelled', 'Auto Cancel', 'Deleted', 'No show', 'Fruitless')
    -- Viagem sem motorista só entra se ainda for futura
    AND (COALESCE(CAST(v.driver_id AS VARCHAR), '') NOT IN ('0', '') OR TRY(DATE(v.orig_sta)) >= p.hoje)
),

-- 7. Regras de negócio: status da viagem, tempo de expedição e dia operacional
regras AS (
  SELECT
    b.*,
    vv.*,
    CASE
      WHEN b.partida_real_origem IS NOT NULL THEN 'PARTIU DA ORIGEM'
      WHEN b.chegada_real_origem IS NOT NULL THEN 'EM EXPEDICAO'
      WHEN b.partida_plan_origem >= p.agora  THEN 'PLANEJADO'
      ELSE 'AGUARDANDO ORIGEM'
    END AS status_viagem,
    -- Horas entre chegada e partida na origem; viagem aberta conta até agora
    CASE
      WHEN b.chegada_real_origem IS NULL THEN NULL
      WHEN b.partida_real_origem IS NULL AND b.status_agrupado <> 'ABERTA' THEN NULL
      ELSE GREATEST(0.0, DATE_DIFF('minute', b.chegada_real_origem, COALESCE(b.partida_real_origem, p.agora)) / 60.0)
    END AS tempo_expedicao_h,
    -- Dia operacional vira às 06h: antes disso, o evento pertence ao dia anterior
    DATE(b.chegada_real_origem - INTERVAL '6' HOUR) AS dia_op_chegada,
    DATE(b.partida_real_origem - INTERVAL '6' HOUR) AS dia_op_expedicao,
    DATE(b.partida_plan_origem - INTERVAL '6' HOUR) AS dia_op_planejado,
    -- Média de pacotes por TO: base do fallback de porte
    CASE WHEN COALESCE(b.tos_total, 0) = 0 THEN 0
         ELSE CAST(COALESCE(b.pacotes_total, 0) AS DOUBLE) / b.tos_total END AS media_pacotes_por_to
  FROM base b
  CROSS JOIN params p
  LEFT JOIN volume_viagem vv ON b.trip_key = vv.trip_key_vol
)

-- 8. Projeção final: detalhe por TO quando existe; senão, volume planejado da viagem
SELECT
  trip_number,
  destino,
  veiculo,
  status_agrupado,
  status_viagem,
  pacotes_total,
  tos_total,
  DATE_FORMAT(chegada_plan_origem,  '%Y-%m-%d %H:%i') AS chegada_planejada_origem,
  DATE_FORMAT(partida_plan_origem,  '%Y-%m-%d %H:%i') AS partida_planejada_origem,
  DATE_FORMAT(chegada_real_origem,  '%Y-%m-%d %H:%i') AS chegada_realizada_origem,
  DATE_FORMAT(partida_real_origem,  '%Y-%m-%d %H:%i') AS partida_realizada_origem,
  DATE_FORMAT(inicio_carregamento,  '%Y-%m-%d %H:%i') AS inicio_carregamento,
  DATE_FORMAT(chegada_plan_destino, '%Y-%m-%d %H:%i') AS chegada_planejada_destino,
  DATE_FORMAT(chegada_real_destino, '%Y-%m-%d %H:%i') AS chegada_realizada_destino,
  DATE_FORMAT(deslacre,             '%Y-%m-%d %H:%i') AS deslacre,
  tempo_expedicao_h,
  dia_op_chegada,
  dia_op_expedicao,
  dia_op_planejado,

  -- Embalagem: sem detalhe direto e sem transbordo, usa o planejado do JSON
  CASE
    WHEN COALESCE(tos_sacas_direto, 0) > 0     THEN tos_sacas_direto
    WHEN COALESCE(tos_sacas_transbordo, 0) = 0 THEN COALESCE(tos_saca_plan, 0)
    ELSE 0
  END                                AS tos_sacas_direto,
  COALESCE(tos_sacas_transbordo, 0)  AS tos_sacas_transbordo,
  -- pacotes de sacas e scuttle/pallet: mesmo padrão

  -- Porte: com detalhe por TO, usa o detalhe. Sem detalhe, a viagem inteira entra
  -- em UMA faixa, definida pela média de pacotes por TO (evita contagem dupla).
  CASE
    WHEN COALESCE(tos_com_porte, 0) > 0 THEN COALESCE(tos_p_pp_direto, 0)
    WHEN media_pacotes_por_to <= 30     THEN COALESCE(tos_total, 0)
    ELSE 0
  END                                AS tos_p_pp_direto,
  CASE
    WHEN COALESCE(tos_com_porte, 0) > 0 THEN COALESCE(pacotes_p_pp_direto, 0)
    WHEN media_pacotes_por_to <= 30     THEN COALESCE(pacotes_total, 0)
    ELSE 0
  END                                AS pacotes_p_pp_direto,
  COALESCE(tos_p_pp_transbordo, 0)   AS tos_p_pp_transbordo
  -- M (30-50), G (50-100), BULKY (100-200) e MAIS_200 (>200): mesmo padrão
FROM regras
CROSS JOIN params p
WHERE dia_op_planejado         >= p.hoje - INTERVAL '62' DAY
   OR dia_op_expedicao         >= p.hoje - INTERVAL '62' DAY
   OR dia_op_chegada           >= p.hoje - INTERVAL '62' DAY
   OR DATE(chegada_plan_origem) >= p.hoje - INTERVAL '62' DAY
ORDER BY COALESCE(partida_real_origem, chegada_real_origem, partida_plan_origem, chegada_plan_origem);
`;

const etapas: CaseStep[] = [
  {
    title: "Parâmetros de data",
    detail: <>Calcula &quot;hoje&quot; e &quot;agora&quot; uma única vez no fuso America/Sao_Paulo, para todas as etapas usarem a mesma referência.</>,
    tools: ["CTE", "AT TIME ZONE"]
  },
  {
    title: "Grão TO: limpar e classificar",
    detail: (
      <>
        Padroniza chaves e textos, converte o indicador de transbordo que chega em vários formatos e classifica cada TO uma vez: tipo de
        embalagem e faixa de porte (pelo cadastro ou, na falta, pela quantidade de pacotes).
      </>
    ),
    tools: ["TRIM / UPPER / NULLIF", "CASE", "COUNT DISTINCT"]
  },
  {
    title: "Grão viagem: volume em uma leitura",
    detail: <>Pivota TOs e pacotes por embalagem, porte e transbordo em colunas, numa única passada pela tabela.</>,
    tools: ["COUNT_IF", "SUM(IF(...))", "Agregação condicional"]
  },
  {
    title: "Eventos sem duplicidade",
    detail: <>Uma viagem pode ser reagendada várias vezes. Fica só a versão mais recente do agendamento.</>,
    tools: ["ROW_NUMBER() OVER", "PARTITION BY"]
  },
  {
    title: "Marcos na estação",
    detail: <>Deslacre mais recente e primeiro início de carregamento de cada viagem.</>,
    tools: ["MAX / MIN", "TRY_CAST"]
  },
  {
    title: "Base de viagens do hub",
    detail: (
      <>
        Janela móvel (65 dias para trás e 14 à frente), exclusão de transferências internas e status descartados, prioridade entre fontes de
        horário e leitura do volume planejado em JSON.
      </>
    ),
    tools: ["COALESCE", "json_extract_scalar", "LEFT JOIN"]
  },
  {
    title: "Regras de negócio",
    detail: <>Status da viagem, tempo de expedição em horas e dia operacional que vira às 06h.</>,
    tools: ["CASE", "DATE_DIFF", "INTERVAL"]
  },
  {
    title: "Projeção final com fallback",
    detail: (
      <>
        Usa o detalhe por TO quando existe. Sem detalhe, usa o volume planejado da viagem, colocando a viagem inteira em uma única faixa de
        porte.
      </>
    ),
    tools: ["CASE", "DATE_FORMAT", "Fallback"]
  }
];

const regras: { regra: string; como: string; porque: string }[] = [
  {
    regra: "Dia operacional",
    como: "Evento antes das 06h conta no dia anterior: DATE(ts - INTERVAL '6' HOUR).",
    porque: "O turno da madrugada fecha o dia anterior; a meia-noite distorceria a produção diária."
  },
  {
    regra: "Status da viagem",
    como: "Partiu da origem → Em expedição → Planejado → Aguardando origem, nessa ordem de prioridade.",
    porque: "Um status único por viagem, sem ambiguidade, para o acompanhamento em tempo real."
  },
  {
    regra: "Tempo de expedição",
    como: "Horas entre chegada e partida na origem; viagem aberta conta até agora.",
    porque: "Mostra quanto tempo o veículo ocupa a doca, inclusive o que ainda está carregando."
  },
  {
    regra: "Prioridade entre fontes",
    como: "COALESCE define qual fonte vale para cada horário (evento ou visão em tempo real).",
    porque: "Cada fonte é mais confiável para um horário; a regra fica explícita no código."
  },
  {
    regra: "Fallback de volume",
    como: "Sem detalhe por TO, usa o volume planejado da viagem (JSON).",
    porque: "A viagem nunca aparece zerada só porque o detalhe ainda não chegou."
  },
  {
    regra: "Escopo",
    como: "Exclui transferência interna, viagem sem transportadora e status cancelado/no show.",
    porque: "Só entra o que de fato ocupa a operação de expedição."
  }
];

// Neutraliza as regras globais de table/th/td (min-width 960px, caixa alta, fundo) nesta seção.
const th: CSSProperties = {
  padding: "10px 12px",
  fontSize: "12px",
  fontWeight: 700,
  color: "#334155",
  textAlign: "left",
  textTransform: "none",
  background: "#f1f5f9",
  borderBottom: "1px solid #e2e8f0"
};
const td: CSSProperties = { padding: "10px 12px", fontSize: "12.5px", color: "#475569", borderBottom: "1px solid #e2e8f0", verticalAlign: "top" };

const card: CSSProperties = { padding: "32px", marginBottom: "28px" };
const h2: CSSProperties = { fontSize: "22px", color: "#0f172a", margin: "0 0 6px", fontWeight: 800 };
const lead: CSSProperties = { fontSize: "13px", color: "#64748b", margin: "0 0 18px", lineHeight: 1.6 };

export default function SqlExpedicaoView() {
  const [copied, setCopied] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(sqlExpedicao);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div>
      {/* Topo da Consulta 2 */}
      <div className="card" style={{ ...card, padding: "36px 40px", borderLeft: `6px solid ${ACCENT}`, background: "linear-gradient(180deg, #ffffff 0%, #eff6ff 100%)" }}>
        <span
          style={{
            fontSize: "11px",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            background: "#dbeafe",
            color: "#1d4ed8",
            padding: "4px 10px",
            borderRadius: "999px"
          }}
        >
          Linehaul · Expedição de origem
        </span>
        <h1 style={{ fontSize: "28px", fontWeight: 900, color: "#0f172a", margin: "12px 0", letterSpacing: "-0.02em", lineHeight: 1.2 }}>
          Consulta 2: Histórico de Expedição da malha Linehaul
        </h1>
        <p style={{ fontSize: "15px", color: "#475569", lineHeight: 1.65, margin: "0 0 24px", maxWidth: "960px" }}>
          Uma linha por viagem que sai do hub: status, horários planejados e realizados, tempo de expedição e volume por embalagem, porte e
          transbordo. Base única para acompanhar a doca de expedição e o histórico da malha.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: "14px" }}>
          {[
            { label: "Grão", value: "1 linha por viagem", note: "Detalhe por TO agregado" },
            { label: "Janela", value: "65 + 14 dias", note: "Histórico e viagens futuras" },
            { label: "Status", value: "4 estados", note: "Planejado → Partiu da origem" },
            { label: "Volume", value: "5 faixas de porte", note: "Com e sem transbordo" }
          ].map((h) => (
            <div key={h.label} style={{ background: "#ffffff", padding: "14px 16px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
              <span style={{ fontSize: "11px", color: ACCENT, fontWeight: 700, textTransform: "uppercase" }}>{h.label}</span>
              <strong style={{ display: "block", fontSize: "19px", color: "#0f172a", margin: "2px 0" }}>{h.value}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{h.note}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 1. Resumo executivo */}
      <section className="card" style={card} aria-labelledby="q2-resumo">
        <h2 id="q2-resumo" style={h2}>
          1. Resumo executivo
        </h2>
        <p style={lead}>O que a consulta resolve, em uma frase por tópico.</p>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Os dados de cada viagem estavam espalhados em 4 fontes, com duplicidade de agendamentos e formatos diferentes."
            },
            {
              label: "Solução",
              text: "Uma consulta em 8 etapas que limpa, deduplica e consolida tudo em uma linha por viagem."
            },
            {
              label: "Resultado",
              text: "Status, tempo de expedição e volume por embalagem e porte em uma base única, pronta para painel e planilha."
            },
            { label: "Ferramentas", text: "SQL (Trino/Presto): CTEs, window functions, agregação condicional, JSON e regras de data." }
          ]}
        />
      </section>

      {/* 2. Passo a passo */}
      <section className="card" style={card} aria-labelledby="q2-passos">
        <h2 id="q2-passos" style={h2}>
          2. Passo a passo da consulta
        </h2>
        <p style={lead}>Cada etapa é uma CTE. A numeração é a mesma dos comentários no código.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Consolidei 4 fontes de viagem em uma linha por viagem: deduplico agendamentos com ROW_NUMBER, pivoto volume por embalagem e
          porte numa única leitura e aplico as regras da operação, como o dia que vira às 06h e o fallback para o volume planejado.&quot;
        </PitchBox>
      </section>

      {/* 3. Regras de negócio */}
      <section className="card" style={card} aria-labelledby="q2-regras">
        <h2 id="q2-regras" style={h2}>
          3. Regras de negócio aplicadas
        </h2>
        <p style={lead}>As decisões de negócio ficam explícitas no código, e não escondidas em planilhas.</p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", minWidth: "680px", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th scope="col" style={th}>
                  Regra
                </th>
                <th scope="col" style={th}>
                  Como funciona
                </th>
                <th scope="col" style={th}>
                  Por quê
                </th>
              </tr>
            </thead>
            <tbody>
              {regras.map((r) => (
                <tr key={r.regra}>
                  <th scope="row" style={{ ...td, color: "#0f172a", fontWeight: 700, textAlign: "left", textTransform: "none", background: "transparent", whiteSpace: "nowrap" }}>
                    {r.regra}
                  </th>
                  <td style={td}>{r.como}</td>
                  <td style={td}>{r.porque}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Código */}
      <section className="card" style={card} aria-labelledby="q2-codigo">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
          <div>
            <h2 id="q2-codigo" style={h2}>
              4. Código (versão condensada e anonimizada)
            </h2>
            <p style={{ ...lead, margin: 0 }}>
              Tabelas, hub e agências sanitizados. Blocos repetidos (outros portes e embalagens) aparecem como comentário &quot;mesmo padrão&quot;.
            </p>
          </div>
          <button
            onClick={copiar}
            style={{
              padding: "8px 16px",
              background: copied ? "#166534" : ACCENT,
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer"
            }}
            type="button"
          >
            {copied ? "✓ Consulta copiada" : "Copiar SQL"}
          </button>
        </div>
        <div style={{ background: "#0f172a", borderRadius: "10px", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 16px", background: "#1e293b", borderBottom: "1px solid #334155", flexWrap: "wrap", gap: "8px" }}>
            <span style={{ fontSize: "12px", color: "#94a3b8", fontFamily: "monospace" }}>historico_expedicao_linehaul.sql · Trino / Presto</span>
            <span style={{ fontSize: "11px", color: "#60a5fa", fontFamily: "monospace", fontWeight: 700 }}>8 etapas (CTEs)</span>
          </div>
          <pre
            style={{
              margin: 0,
              padding: "20px",
              maxHeight: "560px",
              overflow: "auto",
              fontFamily: "Consolas, Monaco, 'Courier New', monospace",
              fontSize: "12.5px",
              lineHeight: 1.6,
              color: "#f8fafc"
            }}
          >
            <code>{sqlExpedicao}</code>
          </pre>
        </div>
      </section>

      {/* 5. Decisões de engenharia */}
      <section className="card" style={card} aria-labelledby="q2-decisoes">
        <h2 id="q2-decisoes" style={h2}>
          5. Decisões de engenharia
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", gap: "14px" }}>
          {[
            {
              t: "Classificar uma vez, contar depois",
              d: "Porte e embalagem são definidos uma única vez por TO. A contagem vira COUNT_IF simples, em vez de dezenas de CASE repetidos."
            },
            {
              t: "Uma faixa por viagem no fallback",
              d: "Sem detalhe por TO, a viagem inteira entra só na faixa da média de pacotes por TO. A mesma TO nunca é contada em duas faixas."
            },
            {
              t: "Erros de dado não quebram a consulta",
              d: "TRY_CAST e NULLIF absorvem texto vazio, decimal em campo inteiro e indicadores em formatos diferentes."
            },
            {
              t: "Próxima otimização",
              d: "Filtrar as etapas 2, 4 e 5 pelas viagens da janela antes do ROW_NUMBER, para ler menos histórico a cada execução."
            }
          ].map((x) => (
            <div key={x.t} style={{ background: "#f8fafc", padding: "16px 18px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
              <h3 style={{ fontSize: "14px", color: "#0f172a", margin: "0 0 4px", fontWeight: 700 }}>{x.t}</h3>
              <p style={{ fontSize: "12.5px", color: "#475569", lineHeight: 1.6, margin: 0 }}>{x.d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
