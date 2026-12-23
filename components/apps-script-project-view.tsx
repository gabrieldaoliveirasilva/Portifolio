"use client";

// Caso 1 do Projeto Apps Script: tela de Monitoramento do Leftover Control.
// A demonstração é public/demos/leftover/index.html, gerada a partir de
// apps-script/leftover-control (Index.html + Código.js) por gerar-demo.mjs. Dados 100% sintéticos.
import type { CSSProperties } from "react";
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, pyStyles } from "@/components/python-case-ui";

interface AppsScriptProjectViewProps {
  onBackToCapa?: () => void;
}

const ACCENT = "#071d3b";
const DEMO_URL = "/demos/leftover/index.html";
// Web App publicado na conta Gmail. Ainda roda a versão anterior, que lê uma planilha de demonstração.
const LEFTOVER_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA/exec";
// Altura fixa: os modais da tela usam position: fixed e precisam do viewport do próprio iframe.
const ALTURA_DEMO = 900;

const etapas: CaseStep[] = [
  {
    title: "Ler a programação e o estoque",
    detail:
      "Viagens vêm da aba db_all, TOs da aba tos_packed e o de-para de estações da aba code. As colunas são localizadas pelo cabeçalho, com nomes alternativos aceitos. Nesta réplica, as três tabelas são geradas com os mesmos cabeçalhos, sem ler planilha.",
    tools: ["Mapa de cabeçalhos", "De-para de estações", "Dados sintéticos"],
    pitch: "A regra lê as colunas pelo nome, então a mesma lógica roda sobre a planilha real ou sobre as tabelas da demonstração."
  },
  {
    title: "Limpar e deduplicar",
    detail:
      "Viagem repetida fica com a atualização mais recente. TO repetida fica com o registro Packed, que vence o Packing. Viagens com partida registrada ou status de encerramento saem do monitoramento.",
    tools: ["Map por chave", "Status de encerramento"],
    pitch: "Cada viagem e cada TO aparecem uma vez só, com o registro mais novo."
  },
  {
    title: "Classificar o risco por destino",
    detail:
      "O corte é 1h antes do próximo CPT. Dentro dessa janela, TOs prontas até o corte e ainda não embarcadas viram risco crítico. Se uma viagem já saiu e ficaram TOs prontas antes do corte dela, o destino fica com CPT vencido. Antes da janela, o volume aparece como Packed, sem risco.",
    tools: ["Corte de 1h", "FIFO"],
    pitch: "O alerta só dispara na janela em que ainda dá para agir: 1h antes do CPT."
  },
  {
    title: "Planejar posições e veículos",
    detail:
      "Cada TO de Pallet, Scuttle ou Volumoso ocupa uma posição. A projeção soma Packed e Packing e compara com a capacidade dos veículos com STD nas próximas 12 horas.",
    tools: ["Horizonte de 12h", "Capacidade por tipo", "Combinação mínima"],
    pitch: "O painel diz se falta caminhão, se sobra viagem para cancelar ou se dá para trocar por um veículo menor."
  },
  {
    title: "Cache e concorrência",
    detail:
      "O resultado vai para o CacheService em blocos de 70 KB, por 10 minutos. Com o LockService, quem chega durante um cálculo espera e lê o cache de novo, em vez de recalcular.",
    tools: ["CacheService", "LockService"],
    pitch: "Com várias pessoas abrindo a tela ao mesmo tempo, só a primeira leitura calcula; as outras recebem o cache."
  },
  {
    title: "Levar à ação",
    detail:
      "Cards por destino em ordem de CPT, filtros que respondem sem nova chamada ao servidor, detalhe por tipo e por localização (rua, esteira e ilha), lista das TOs em risco e alerta de TOs sem viagem programada. A tela atualiza sozinha a cada 10 minutos.",
    tools: ["google.script.run", "Filtros no navegador", "Modais de detalhe"],
    pitch: "Do card ao número da TO e à rua onde ela está, em dois cliques."
  }
];

type Regra = { regra: string; como: string };

const regras: Regra[] = [
  { regra: "Corte", como: "1h antes do STD do próximo CPT do destino." },
  { regra: "Risco crítico", como: "O corte já passou: TOs Packed concluídas até o corte e ainda não embarcadas." },
  {
    regra: "CPT vencido",
    como: "Uma viagem do destino já saiu e ficaram TOs prontas antes do corte dela, com o próximo CPT a mais de 1h."
  },
  { regra: "Sem risco", como: "Próximo CPT a mais de 1h e nada pendente de viagem anterior. O volume aparece só como Packed." },
  { regra: "Sem viagem programada", como: "TOs Packed de destinos sem CPT futuro. Vão para o alerta amarelo do topo." },
  { regra: "Posição", como: "Cada TO de Pallet, Scuttle ou Volumoso. Saca não ocupa posição." },
  { regra: "Capacidade", como: "HR 6, 3/4 8, Toco 14, Truck 16 e Carreta 28 posições." },
  {
    regra: "Recomendação",
    como: "Solicitar capacidade, avaliar cancelamento, avaliar redimensionamento, capacidade adequada ou capacidade não validada (tipo de veículo desconhecido)."
  },
  { regra: "Viagem cancelável", como: "Sem chegada registrada, sem início de carregamento e sem status de pátio, doca ou carregamento." },
  { regra: "Localização", como: "Rua; sem rua, esteira e ilha; sem as duas, área de staging." }
];

const codigoRisco = String.raw`// Código.js · risco do próximo CPT de cada destino (trecho)
const upcomingTrips = destinationTrips.filter(t => t.stdMs > nowMs && !t.closed);
if (upcomingTrips.length > 0) {
  const nextStdMs = upcomingTrips[0].stdMs;
  const nextTrips = upcomingTrips.filter(trip => trip.stdMs === nextStdMs);
  const cutoffMs = nextStdMs - LEFTOVER_CONFIG.LEAD_TIME_HOURS * 3600000;
  const isCutoffReached = nowMs >= cutoffMs;

  // Regra de Negócio: Faltando mais de 1h para o CPT (nowMs < cutoffMs), trata-se de carregamento futuro.
  // O volume pronto é exibido como "Pacotes Prontos (Packed)", mas NÃO entra em Risco de Leftover.
  // Somente entra em Risco quando atinge a janela operacional de 1h antes do CPT (nowMs >= cutoffMs),
  // ou se o pacote já tiver perdido um CPT anterior que partiu/venceu hoje.
  const upcomingRiskItems = isCutoffReached
    ? packedItems.filter(item => item.completeMs <= cutoffMs)
    : [];

  const riskItems = isCutoffReached ? upcomingRiskItems : overdueItems;
  const riskOrders = sumBy_(riskItems, item => item.orders);
  ...

  let riskSeverity = 'ok';
  if (riskOrders > 0) {
    if (nowMs >= nextStdMs || (!isCutoffReached && overdueItems.length > 0)) {
      riskSeverity = 'overdue';
    } else if (isCutoffReached) {
      riskSeverity = 'critical';
    }
  }
  ...
}`;

const codigoVeiculos = String.raw`// Código.js · recomendação de veículos: projeção de 12h contra a capacidade programada
// (trecho; os objetos de retorno estão com campos abreviados)
if (projectedPositions > knownCapacity) {
  const gap = projectedPositions - knownCapacity;
  return {
    code: 'request',
    label: 'SOLICITAR CAPACIDADE ADICIONAL',
    detail: 'Faltam ' + gap + ' posições para atender a projeção de Packed + Packing.',
    suggestedVehicles: suggestVehicleMix_(gap)
  };
}

const cancellationPlan = findCancellationPlan_(vehicles, projectedPositions);
if (cancellationPlan.cancelled.length) {
  return {
    code: 'cancel',
    label: 'AVALIAR CANCELAMENTO',
    detail: cancellationPlan.cancelled.length + ' viagem(ns) podem ser retiradas mantendo capacidade para a projeção.',
    cancelTripNumbers: cancellationPlan.cancelled.map(vehicle => vehicle.tripNumber)
  };
}

const resize = findResizeSuggestion_(vehicles, projectedPositions);
if (resize) {
  return {
    code: 'resize',
    label: 'AVALIAR REDIMENSIONAMENTO',
    detail: 'A projeção cabe em ' + resize.type + ' (' + resize.capacity + ' posições).'
  };
}
...`;

const codigoCache = String.raw`// Código.js · cache em blocos de 70 KB (o limite de um valor no CacheService é 100 KB)
function writeDashboardCache_(cacheKey, payload) {
  try {
    const serialized = JSON.stringify(payload);
    const chunkCount = Math.ceil(serialized.length / LEFTOVER_CONFIG.CACHE_CHUNK_SIZE);
    if (chunkCount < 1 || chunkCount > LEFTOVER_CONFIG.MAX_CACHE_CHUNKS) {
      console.warn('Payload maior que o limite seguro do cache.');
      return;
    }
    const entries = {};
    for (let index = 0; index < chunkCount; index++) {
      const start = index * LEFTOVER_CONFIG.CACHE_CHUNK_SIZE;
      entries[cacheKey + ':chunk:' + index] = serialized.slice(start, start + LEFTOVER_CONFIG.CACHE_CHUNK_SIZE);
    }
    entries[cacheKey + ':meta'] = JSON.stringify({chunkCount: chunkCount});
    CacheService.getScriptCache().putAll(entries, LEFTOVER_CONFIG.CACHE_TTL_SECONDS);
  } catch (error) {
    console.warn('Cache indisponível para gravação: ' + error.message);
  }
}`;

const codigoSintetico = String.raw`// Código.js · leitura da réplica: tabelas sintéticas com os mesmos cabeçalhos das abas
// Na versão em produção, estas três tabelas são lidas das abas db_all, tos_packed e code.
const tables = buildMockTables_(Date.now());
const payload = buildDashboardFromTables_(
  tables.trips,
  tables.packed,
  [],
  tables.codes,
  'Dados sintéticos · db_all + tos_packed + code'
);

// Cada destino tem um cenário fixo, com horários relativos à leitura:
// risco crítico, CPT vencido, sem risco, recomendações de veículo e TOs sem viagem.
{code: 'LMH-CPS', name: 'Hub Campinas', next: 35, status: 'Loading', veh: 'Carreta', risco: 6,
  tipos: {saca: 16, sorter: 6, pallet: 8, scuttle: 7, volumoso: 3}, packing: {pallet: 2, scuttle: 2}},
{code: 'LMH-RPO', name: 'Hub Ribeirão Preto', prev: 75, next: 190, status: 'Assigned', veh: 'Carreta', risco: 7,
  tipos: {saca: 10, pallet: 6, scuttle: 5, volumoso: 2}, packing: {pallet: 2}},
...`;

// Neutraliza as regras globais de th (caixa alta, fundo) nesta tabela.
const thTabela: CSSProperties = {
  padding: "8px 12px",
  textAlign: "left",
  color: "#334155",
  fontWeight: 700,
  fontSize: "12px",
  textTransform: "none",
  background: "transparent"
};

export default function AppsScriptProjectView({ onBackToCapa }: AppsScriptProjectViewProps = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Web App em Google Apps Script que cruza as viagens programadas com as TOs prontas e antecipa, por destino, as sobras (leftover)
            antes do corte de CPT. Também projeta as posições de pallet das próximas 12 horas e recomenda solicitar, cancelar ou trocar
            veículos. Esta é a tela de Monitoramento, com dados sintéticos.
          </>
        }
        highlights={[
          { label: "Corte", value: "1h antes do CPT", note: "Risco crítico e CPT vencido" },
          { label: "Planejamento", value: "12 horas", note: "Posições de pallet x veículos" },
          { label: "Veículos", value: "5 tipos", note: "De HR (6) a Carreta (28 posições)" },
          { label: "Cache", value: "10 min", note: "Blocos de 70 KB no CacheService" }
        ]}
        kicker="Caso 1 · Apps Script · Web App"
        title="Leftover Control: sobras por destino antes do corte de CPT"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="lo-demo">
        <h2 id="lo-demo" style={pyStyles.h2}>
          1. Demonstração interativa
        </h2>
        <p style={pyStyles.lead}>
          Mesma tela e mesmas regras do Web App. Experimente os filtros, abra um card, as posições de pallet, o card de risco e o alerta de TOs
          sem viagem. Os horários são gerados a partir do momento em que a página abre.
        </p>
        <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", overflow: "hidden", background: "#eef2f7" }}>
          <iframe
            loading="lazy"
            src={DEMO_URL}
            style={{ display: "block", width: "100%", height: `${ALTURA_DEMO}px`, border: 0 }}
            title="Demonstração do Leftover Control (Monitoramento) com dados sintéticos"
          />
        </div>
        <p style={{ fontSize: "12px", color: "#64748b", margin: "10px 0 0", lineHeight: 1.6 }}>
          No portfólio, um substituto de <code>google.script.run</code> chama as funções de <code>Código.js</code> no próprio navegador.{" "}
          <a href={DEMO_URL} rel="noopener noreferrer" style={{ color: "#0369a1", fontWeight: 700 }} target="_blank">
            Abrir a demonstração em tela cheia ↗
          </a>
        </p>
        <p style={{ margin: "12px 0 0" }}>
          <a
            href={LEFTOVER_WEB_APP_URL}
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: ACCENT,
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              padding: "9px 16px",
              borderRadius: "8px",
              textDecoration: "none"
            }}
            target="_blank"
          >
            Abrir o Web App publicado (versão anterior) ↗
          </a>
          <span style={{ display: "block", fontSize: "12px", color: "#64748b", marginTop: "6px" }}>
            A versão publicada no Apps Script ainda é a anterior, que lê uma planilha de demonstração. A demonstração acima já usa o código
            novo.
          </span>
        </p>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lo-resumo">
        <h2 id="lo-resumo" style={pyStyles.h2}>
          2. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Descobrir sobras só depois da partida custa um novo veículo ou um dia de atraso. Viagens e TOs prontas ficavam em abas separadas."
            },
            {
              label: "Solução",
              text: "Um painel por destino que cruza programação e estoque, aplica o corte de 1h antes do CPT e projeta posições e veículos das próximas 12 horas."
            },
            {
              label: "Resultado",
              text: "A equipe vê o risco enquanto ainda dá para agir, sabe quais TOs e em que rua estão e recebe a recomendação de solicitar, cancelar ou trocar veículos."
            },
            {
              label: "Ferramentas",
              text: "Google Apps Script (HtmlService, CacheService, LockService), Google Sheets e JavaScript no navegador."
            }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lo-passos">
        <h2 id="lo-passos" style={pyStyles.h2}>
          3. Passo a passo: da planilha ao alerta
        </h2>
        <p style={pyStyles.lead}>Cada etapa traz, entre aspas, a ideia central em uma frase.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Criei em Apps Script um painel que antecipa as sobras por destino na janela de 1h antes do CPT e planeja as posições de pallet
          das próximas 12 horas, recomendando solicitar, cancelar ou trocar veículos. O cálculo fica em cache em blocos de 70 KB, com trava
          para leituras simultâneas.&quot;
        </PitchBox>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lo-regras">
        <h2 id="lo-regras" style={pyStyles.h2}>
          4. Regras de negócio
        </h2>
        <p style={pyStyles.lead}>As mesmas da versão em produção; só os dados são sintéticos.</p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", minWidth: "560px" }}>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                {["Regra", "Como funciona"].map((h) => (
                  <th key={h} scope="col" style={thTabela}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {regras.map((r) => (
                <tr key={r.regra} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "8px 12px", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap" }}>{r.regra}</td>
                  <td style={{ padding: "8px 12px", color: "#334155", lineHeight: 1.55 }}>{r.como}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lo-codigo">
        <h2 id="lo-codigo" style={pyStyles.h2}>
          5. Código (trechos)
        </h2>
        <p style={pyStyles.lead}>
          Projeto completo em <code>apps-script/leftover-control</code>. Destinos, viagens, placas, motoristas e transportadoras são fictícios.
          Partes repetitivas foram abreviadas com &quot;...&quot;.
        </p>
        <PyCodeTabs
          files={[
            { id: "risco", label: "Código.js · risco", code: codigoRisco },
            { id: "veiculos", label: "Código.js · veículos", code: codigoVeiculos },
            { id: "cache", label: "Código.js · cache", code: codigoCache },
            { id: "sintetico", label: "Código.js · dados sintéticos", code: codigoSintetico }
          ]}
        />
      </section>
    </div>
  );
}
