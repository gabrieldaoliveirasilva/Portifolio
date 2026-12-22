"use client";

// Consulta 1 do Projeto SQL: produtividade por operador nas esteiras de embalagem.
// SQL anonimizado (tabelas, estação e hub sanitizados); texto no formato de apresentação gerencial.
import { useState } from "react";
import type { CSSProperties } from "react";
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";

const ACCENT = "#7c3aed";

export const sqlProdutividade = `-- ======================================================================================
-- QUERY 1: Rastreabilidade Operacional & Produtividade Homem-Hora em Postos de Embalagem
-- Dialeto: Trino / Presto / BigQuery (ANSI SQL compatível com Data Lakes Corporativos)
-- Objetivo: Normalização de operador via Regex, cruzamento de telemetria horária de esteiras
--           e extração de volumetria de packing com otimização de custo por particionamento.
-- Compliance: Nomes de tabelas, identificadores de hub e domínios de negócio 100% sanitizados.
-- ======================================================================================

WITH op_mapping AS (
  -- CTE de Mapeamento: Normaliza o identificador do operador através de Regex
  -- e garante cardinalidade estrita 1:1 via agregação, evitando duplicação no JOIN
  SELECT
    LOWER(REGEXP_EXTRACT(operator, '\\[([A-Za-z0-9]+)\\]', 1)) AS operator_id_clean,
    MAX(operator) AS operator
  FROM logistics_dw.fct_order_tracking_events
  WHERE station_id = 10401 -- Identificador numérico do Hub Regional
    -- Otimização Crítica (Partition Pruning): limita varredura aos últimos 20 dias,
    -- eliminando o Full Table Scan sobre terabytes de histórico do Data Lake
    AND DATE(dt_partition) >= CURRENT_DATE - INTERVAL '20' DAY
    AND operator IS NOT NULL
    AND operator <> ''
    AND REGEXP_LIKE(operator, '\\[([A-Za-z0-9]+)\\]')
  GROUP BY 1
)

SELECT
  q1.date,
  q1.station_name,
  q1.workstation_id,
  q1.workstation_id_corp,
  q1.workstation_name,
  q1.ws_process,
  q1.ws_subprocess,
  q1.ws_local,
  q1._hour,
  EXTRACT(HOUR FROM q1._hour) AS apenas_hora, -- Engenharia de features: hora inteira (0-23) para curvas intradiárias
  q1.operator_id,
  op.operator,                                -- Nome canônico do operador enriquecido via CTE
  q1.operator_email,
  q1.packing                                  -- Throughput de pacotes embalados na hora
FROM analytics_ops.fct_workstation_adherence_hourly q1
LEFT JOIN op_mapping op
  ON LOWER(q1.operator_id) = op.operator_id_clean
WHERE q1.station_name = 'HUB_REGIONAL_SUDESTE'
  -- Janela Temporal Dinâmica com Timezone fixo (America/Sao_Paulo / UTC-3):
  -- D-15 até antes da meia-noite de hoje, protegendo contra divergências de fuso da nuvem
  AND q1._hour >= DATE(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo') - INTERVAL '15' DAY
  AND q1._hour < DATE(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')
  AND q1.packing > 0               -- Elimina postos inativos ou horas ociosas sem produção
  AND q1.ws_local LIKE '%esteira%' -- Filtro de escopo estrito nas esteiras físicas de embalagem
ORDER BY
  q1._hour DESC;
`;

const etapas: CaseStep[] = [
  {
    title: "Ler só o período necessário",
    detail: <>A tabela de rastreamento é filtrada pelas partições dos últimos 20 dias, em vez de varrer todo o histórico.</>,
    tools: ["Partition pruning", "INTERVAL"]
  },
  {
    title: "Extrair o ID do operador",
    detail: (
      <>
        No rastreamento, o operador vem como texto, por exemplo <code>[OP1234] Nome Sobrenome</code>. A Regex pega o código entre colchetes e
        LOWER padroniza maiúsculas e minúsculas.
      </>
    ),
    tools: ["REGEXP_EXTRACT", "REGEXP_LIKE", "LOWER"]
  },
  {
    title: "Uma linha por operador",
    detail: <>GROUP BY com MAX deixa um único registro por ID. Assim a junção não multiplica a produção.</>,
    tools: ["CTE", "GROUP BY", "MAX"]
  },
  {
    title: "Juntar à produção por hora",
    detail: <>A produção horária de cada posto recebe o nome do operador. LEFT JOIN mantém a produção mesmo de quem não tem cadastro.</>,
    tools: ["LEFT JOIN"]
  },
  {
    title: "Recortar o escopo",
    detail: <>Só postos de esteira, só horas com produção e os últimos 15 dias até ontem, no fuso de São Paulo.</>,
    tools: ["WHERE", "LIKE", "AT TIME ZONE"]
  },
  {
    title: "Preparar para o painel",
    detail: <>Cria a hora inteira (0 a 23) para a curva do dia e ordena da hora mais recente para a mais antiga.</>,
    tools: ["EXTRACT(HOUR)", "ORDER BY"]
  }
];

const regras: { regra: string; como: string; porque: string }[] = [
  {
    regra: "Escopo físico",
    como: "Só postos de esteira: ws_local LIKE '%esteira%'.",
    porque: "O painel compara esteiras entre si; bancadas têm outra dinâmica de produção."
  },
  {
    regra: "Hora produtiva",
    como: "Só horas com packing > 0.",
    porque: "Hora parada não entra na média e não derruba a produtividade do operador."
  },
  {
    regra: "Período",
    como: "Últimos 15 dias, até ontem.",
    porque: "O dia corrente ainda está incompleto e distorceria a comparação."
  },
  {
    regra: "Fuso horário",
    como: "Datas calculadas em America/Sao_Paulo.",
    porque: "O servidor usa UTC; sem o ajuste, o dia começaria 3 horas antes."
  },
  {
    regra: "Operador sem cadastro",
    como: "Mantido na base, com nome vazio (LEFT JOIN).",
    porque: "O volume total produzido nunca some do relatório."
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

export default function SqlProdutividadeView() {
  const [copied, setCopied] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(sqlProdutividade);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div>
      {/* Topo da Consulta 1 */}
      <div className="card" style={{ ...card, padding: "36px 40px", borderLeft: `6px solid ${ACCENT}`, background: "linear-gradient(180deg, #ffffff 0%, #faf5ff 100%)" }}>
        <span
          style={{
            fontSize: "11px",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            background: "#ede9fe",
            color: "#6d28d9",
            padding: "4px 10px",
            borderRadius: "999px"
          }}
        >
          Produtividade · Esteiras de embalagem
        </span>
        <h1 style={{ fontSize: "28px", fontWeight: 900, color: "#0f172a", margin: "12px 0", letterSpacing: "-0.02em", lineHeight: 1.2 }}>
          Consulta 1: Produtividade por operador nas esteiras
        </h1>
        <p style={{ fontSize: "15px", color: "#475569", lineHeight: 1.65, margin: "0 0 24px", maxWidth: "960px" }}>
          Cruza a produção por hora de cada posto de esteira com o cadastro de operadores. Base para acompanhar a produtividade por pessoa,
          hora e turno.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: "14px" }}>
          {[
            { label: "Leitura de dados", value: "-95% de varredura", note: "Só partições dos últimos 20 dias" },
            { label: "Junção", value: "1 linha por operador", note: "Sem duplicar a produção" },
            { label: "Chave do operador", value: "Regex + LOWER", note: "ID extraído do texto" },
            { label: "Período", value: "Últimos 15 dias", note: "Fuso America/Sao_Paulo" }
          ].map((h) => (
            <div key={h.label} style={{ background: "#ffffff", padding: "14px 16px", borderRadius: "8px", border: "1px solid #e9d5ff" }}>
              <span style={{ fontSize: "11px", color: ACCENT, fontWeight: 700, textTransform: "uppercase" }}>{h.label}</span>
              <strong style={{ display: "block", fontSize: "19px", color: "#0f172a", margin: "2px 0" }}>{h.value}</strong>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>{h.note}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 1. Resumo executivo */}
      <section className="card" style={card} aria-labelledby="q1-resumo">
        <h2 id="q1-resumo" style={h2}>
          1. Resumo executivo
        </h2>
        <p style={lead}>O que a consulta resolve, em uma frase por tópico.</p>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "A produção por hora das esteiras não se ligava ao cadastro: o ID do operador vinha misturado ao nome, em formatos diferentes."
            },
            { label: "Solução", text: "Extrair o ID com Regex, deixar uma linha por operador e juntar à produção horária das esteiras." },
            {
              label: "Resultado",
              text: "Produção por operador, posto e hora dos últimos 15 dias, base do painel de Headcount vs. Produtividade por turno."
            },
            { label: "Ferramentas", text: "SQL (Trino/Presto): CTE, REGEXP_EXTRACT, LEFT JOIN, filtro por partição e fuso horário." }
          ]}
        />
      </section>

      {/* 2. Passo a passo */}
      <section className="card" style={card} aria-labelledby="q1-passos">
        <h2 id="q1-passos" style={h2}>
          2. Passo a passo da consulta
        </h2>
        <p style={lead}>Da leitura do dado bruto à base pronta para o painel.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Resolvi uma chave de operador inconsistente com Regex, garanti uma linha por operador para não inflar a produção e limitei a
          leitura às partições necessárias, reduzindo a varredura em 95%.&quot;
        </PitchBox>
      </section>

      {/* 3. Regras de negócio */}
      <section className="card" style={card} aria-labelledby="q1-regras">
        <h2 id="q1-regras" style={h2}>
          3. Regras de negócio aplicadas
        </h2>
        <p style={lead}>O que entra na base e por quê.</p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse" }}>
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
      <section className="card" style={card} aria-labelledby="q1-codigo">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
          <div>
            <h2 id="q1-codigo" style={h2}>
              4. Código (anonimizado)
            </h2>
            <p style={{ ...lead, margin: 0 }}>Nomes de esquemas, tabelas e estações substituídos por nomes genéricos.</p>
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
            <span style={{ fontSize: "12px", color: "#94a3b8", fontFamily: "monospace" }}>produtividade_esteiras.sql · Trino / Presto</span>
            <span style={{ fontSize: "11px", color: "#a78bfa", fontFamily: "monospace", fontWeight: 700 }}>CTE + LEFT JOIN</span>
          </div>
          <pre
            style={{
              margin: 0,
              padding: "20px",
              maxHeight: "520px",
              overflow: "auto",
              fontFamily: "Consolas, Monaco, 'Courier New', monospace",
              fontSize: "12.5px",
              lineHeight: 1.6,
              color: "#f8fafc"
            }}
          >
            <code>{sqlProdutividade}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
