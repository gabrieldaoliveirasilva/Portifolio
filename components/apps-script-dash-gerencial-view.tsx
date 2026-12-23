"use client";

// Caso 2 do Projeto Apps Script: réplica da página "Dash Gerencial" do Painel do Líder Inbound.
// A demonstração é public/demos/dash-gerencial/index.html, gerada a partir de
// apps-script/dash-gerencial-inbound (Index.html + Código.js) por gerar-demo.mjs. Dados 100% sintéticos.
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, pyStyles } from "@/components/python-case-ui";

const ACCENT = "#18386e";
const DEMO_URL = "/demos/dash-gerencial/index.html";
// Web App publicado (acesso público, dados sintéticos): mesmo Código.js e Index.html do repositório.
export const DASH_GERENCIAL_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbyDUT3DHQ5bqphVRWIbvJvlfD3ia0fqtZ5z0ruyNi2J_SyQ-z8tiBVd0zBWMoRzzfur/exec";
const ALTURA_MINIMA = 900;

const etapas: CaseStep[] = [
  {
    title: "Ler as bases em lote",
    detail: "No painel original, uma chamada à API do Sheets traz meta de AWT, justificativas e fila atual; o histórico de viagens vem em outra leitura. As colunas são localizadas pelo cabeçalho, não pela posição. Nesta réplica, as mesmas funções devolvem dados sintéticos no mesmo formato, sem ler planilha.",
    tools: ["Sheets API batchGet (no original)", "Mapa de cabeçalhos"],
    pitch: "Leio todas as bases numa só ida ao Sheets e localizo as colunas pelo nome, então a tela não quebra quando alguém muda a ordem da planilha."
  },
  {
    title: "Cruzar o histórico com a fila em tempo real",
    detail: "O histórico demora a fechar as viagens. A fila atual define quem está em fila ou em doca agora, e o log da fila dá o horário de saída enquanto o histórico não atualiza.",
    tools: ["Fila atual", "Log de saída da fila"],
    pitch: "O status do momento vem da fila em tempo real; o histórico entra só quando fecha a viagem. Assim o gestor não vê carro já descarregado como aberto."
  },
  {
    title: "Aplicar as regras do piso",
    detail: "Dia operacional das 06h às 06h, turno pelo horário real da descarga, ETA no prazo dentro de ±20 min e meta de doca pelo volume da viagem.",
    tools: ["Dia operacional", "Turno real", "Janela de ETA"],
    pitch: "A viagem conta no turno em que realmente descarregou, não no programado. A programação continua valendo para medir aderência e pontualidade."
  },
  {
    title: "Carregar em 3 chamadas independentes",
    detail: "Viagens, backlog do stage-in e capacidade de packing chegam em paralelo, cada uma com tratamento de sucesso e falha. Se uma falhar, o resto do painel aparece. A capacidade fica 5 min em cache.",
    tools: ["google.script.run", "withFailureHandler", "CacheService"],
    pitch: "Separei a tela em três leituras paralelas: uma base lenta ou fora do ar não derruba o painel inteiro."
  },
  {
    title: "Calcular os indicadores no navegador",
    detail: "Com as viagens na tela, trocar turno, transbordo, status ou busca refaz KPIs, gráficos e rankings na hora, sem nova chamada ao servidor. Com hoje no período, recarrega a cada minuto.",
    tools: ["JavaScript", "Chart.js", "Datalabels"],
    pitch: "Os filtros respondem na hora porque o cálculo roda no navegador; o servidor só é chamado quando muda o período."
  },
  {
    title: "Levar à ação",
    detail: "Estouros sem justificativa aparecem como pendentes, rankings mostram origens e transportadoras com AWT alto, e a tabela copia o recorte filtrado para colar numa planilha.",
    tools: ["Chips de status", "Ordenação", "Copiar em TSV"],
    pitch: "O painel termina numa lista de ações: quais estouros justificar, quais origens cobrar e o recorte pronto para a reunião."
  }
];

type Regra = { regra: string; como: string };

const regras: Regra[] = [
  { regra: "Dia operacional", como: "Das 06h às 06h. Um horário antes das 06h pertence ao dia anterior." },
  { regra: "Turno", como: "T1 06h–14h, T2 14h–22h, T3 22h–06h, pelo horário real da descarga (ou da docagem ou da chegada, se ainda não terminou)." },
  { regra: "Aderência à programação", como: "Programadas do período que descarregaram no dia planejado ou antes ÷ programadas do período." },
  { regra: "AWT", como: "Fila (chegada até docagem) + doca (docagem até fim da descarga). Meta de 4h." },
  { regra: "Estouro de fila", como: "Fila acima de 3h. Sem motivo registrado, aparece como pendente." },
  { regra: "Estouro de doca", como: "Tempo de doca acima da meta pelo volume da viagem." },
  { regra: "Pontualidade", como: "Até 20 min do ETA, para mais ou para menos: no prazo. Fora disso: adiantado ou atrasado." },
  { regra: "Ocultar transbordo", como: "Tira as viagens de origens de transbordo de todos os indicadores e do backlog." },
  { regra: "Capacidade de packing", como: "Backlog no início da hora + recebido na hora, comparados com o plano de capacidade da hora." }
];

const codigoRegras = String.raw`// Código.js · status, turno, dia operacional e pontualidade de cada viagem
if (cheg && cheg > agora) { cheg = null; dock = null; fimTs = null; }
if (dock && dock > agora) { dock = null; fimTs = null; }
if (fimTs && fimTs > agora) fimTs = null;
const status = fimTs ? 'Descarregada' : dock ? 'Em doca' : cheg ? 'Em fila' : 'Não chegou';

// A viagem conta no turno em que descarregou. Sem fim: início da doca; ainda na fila: chegada.
// Só a que não chegou fica no planejado. A programação vale para aderência e ETA.
const turnoPlan = dgTurnoDaHora_(new Date(etaPlan).getHours());
const refTs = fimTs || dock || cheg;
const opDia = refTs ? dgDiaOperacional_(refTs) : dia;

// Pontualidade: ±20 min do ETA = no prazo.
let stEta = '';
if (cheg) {
  const difMin = (cheg - etaPlan) / 60000;
  stEta = difMin < -DG.ETA_JANELA_MIN ? 'EARLY' : difMin > DG.ETA_JANELA_MIN ? 'DELAY' : 'ON TIME';
}

// Hora antes das 06h pertence ao dia operacional anterior (12/11 05:00 = dia 11/11).
function dgDiaOperacional_(ts) {
  const d = new Date(ts);
  if (d.getHours() < DG.INICIO_DIA_H) d.setDate(d.getDate() - 1);
  return dgIso_(d);
}`;

const codigoChamadas = String.raw`// Index.html · três leituras em paralelo, cada uma com sucesso e falha
const req = ++gd.req; // só a resposta mais nova chega à tela
google.script.run.withSuccessHandler(res => {
  if (!fimCarga()) return;
  if (!res || res.erro) { gdEmpty(res && res.erro ? res.erro : 'O servidor não retornou dados.'); return; }
  gd.rows = res.rows || []; gd.metaAwtMs = res.metaAwtMs; gd.metaFilaMs = res.metaFilaMs;
  renderDashGerencial();
  gdRenderBacklog();
}).withFailureHandler(e => {
  if (!fimCarga()) return;
  gdEmpty('Erro ao carregar o Dash: ' + (e && e.message ? e.message : e));
}).getDashGerencial(ini, fim);

// Backlog e capacidade: leituras separadas, para não atrasar nem derrubar o resto do dash.
google.script.run.withSuccessHandler(res => { /* fotos do stage-in */ gdRenderBacklog(); })
  .withFailureHandler(e => { gdBl.erro = 'Erro ao carregar o backlog do stage-in'; gdRenderBacklog(); })
  .getBacklogStageIn(ini, fim);
google.script.run.withSuccessHandler(res => { /* capacidade por hora */ gdRenderBacklog(); })
  .withFailureHandler(e => { gdBl.capErro = 'Erro ao carregar a capacidade de packing'; gdRenderBacklog(); })
  .getCapacidadePacking(ini, fim);`;

const codigoIndicadores = String.raw`// Index.html · indicadores calculados no navegador (filtros sem nova chamada ao servidor)
const gdEstFila = r => r.status === 'Descarregada' && r.filaMs != null && r.filaMs > gd.metaFilaMs;
const gdEstDoca = r => r.status === 'Descarregada' && r.docaMs > r.metaDocaMs;
const gdAwt = r => (r.status === 'Descarregada' && r.fim && r.filaMs != null) ? r.filaMs + r.docaMs : null;

// Aderência: das viagens PROGRAMADAS para o período, quantas descarregaram no dia planejado (ou antes).
const planejadas = gd.rows.filter(r => r.tipo === 'Programada' && r.planDia >= gd.ini && r.planDia <= gd.fim
  && gdTurnoOk(r, 'turnoPlan') && gdTransbOk(r));
const cumpridas = planejadas.filter(r => r.status === 'Descarregada' && r.opDia <= r.planDia).length;
const ader = planejadas.length ? cumpridas / planejadas.length * 100 : null;

function gdStats(list) {
  const s = { n: 0, pac: 0, awtS: 0, awtN: 0, ok: 0, est: 0, pend: 0 };
  list.forEach(r => {
    s.n++; s.pac += r.pac;
    const awt = gdAwt(r);
    if (awt != null) { s.awtS += awt; s.awtN++; }
    const eF = gdEstFila(r), eD = gdEstDoca(r);
    if (eF || eD) { s.est++; if ((eF && !r.motFila) || (eD && !r.motDoca)) s.pend++; } else s.ok++;
  });
  s.awt = s.awtN ? s.awtS / s.awtN : null;
  s.pctOk = s.n ? s.ok / s.n * 100 : null;
  return s;
}`;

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

export default function AppsScriptDashGerencialView({ onBackToCapa }: { onBackToCapa?: () => void } = {}) {
  const [altura, setAltura] = useState(ALTURA_MINIMA);

  // A demonstração informa a própria altura (postMessage), para o iframe não ter rolagem dupla.
  useEffect(() => {
    const receber = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const dados = e.data as { tipo?: string; altura?: unknown } | null;
      if (!dados || dados.tipo !== "dash-gerencial-altura" || typeof dados.altura !== "number") return;
      setAltura(Math.max(ALTURA_MINIMA, Math.ceil(dados.altura)));
    };
    window.addEventListener("message", receber);
    return () => window.removeEventListener("message", receber);
  }, []);

  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Web App em Google Apps Script que reúne, para o período e o turno escolhidos, a descarga de veículos do inbound, a aderência à
            programação, o AWT, a pontualidade de chegada e o backlog do stage-in comparado com a capacidade de packing. Esta é a réplica da
            página Dash Gerencial, com dados sintéticos.
          </>
        }
        highlights={[
          { label: "Leituras", value: "3 em paralelo", note: "Viagens, stage-in e capacidade" },
          { label: "Indicadores", value: "7 KPIs", note: "Aderência, AWT, pontualidade e mais" },
          { label: "Dia operacional", value: "06h → 06h", note: "Turnos T1, T2 e T3" },
          { label: "Atualização", value: "A cada 1 min", note: "Quando hoje está no período" }
        ]}
        kicker="Caso 2 · Apps Script · Web App"
        title="Dash Gerencial Inbound: descarga, AWT e capacidade num só painel"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="dg-demo">
        <h2 id="dg-demo" style={pyStyles.h2}>
          1. Demonstração interativa
        </h2>
        <p style={pyStyles.lead}>
          Mesma tela e mesmas regras do Web App. Experimente o período, os turnos, as visões do backlog, os filtros da tabela e a ordenação.
          Os dados são gerados por data e mudam ao longo do dia de hoje.
        </p>
        <div style={{ border: "1px solid #e2e8f0", borderRadius: "10px", overflow: "hidden", background: "#eef1f6" }}>
          <iframe
            allow="clipboard-write"
            loading="lazy"
            src={DEMO_URL}
            style={{ display: "block", width: "100%", height: `${altura}px`, border: 0 }}
            title="Demonstração do Dash Gerencial Inbound com dados sintéticos"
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
            href={DASH_GERENCIAL_WEB_APP_URL}
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "#18386e",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              padding: "9px 16px",
              borderRadius: "8px",
              textDecoration: "none"
            }}
            target="_blank"
          >
            Abrir Web App no Google Apps Script ↗
          </a>
          <span style={{ display: "block", fontSize: "12px", color: "#64748b", marginTop: "6px" }}>
            Versão publicada: as funções rodam no servidor do Apps Script, sem login.
          </span>
        </p>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="dg-resumo">
        <h2 id="dg-resumo" style={pyStyles.h2}>
          2. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Descarga, fila, justificativas e capacidade ficavam em planilhas separadas. Fechar o turno ou explicar um atraso exigia montar o retrato à mão."
            },
            {
              label: "Solução",
              text: "Um painel único que cruza programação, fila em tempo real, histórico de viagens, stage-in e plano de capacidade, com filtros por período e turno."
            },
            {
              label: "Resultado",
              text: "Liderança e gestão olham os mesmos números: aderência, AWT, estouros pendentes de justificativa e risco de backlog acima da capacidade."
            },
            {
              label: "Ferramentas",
              text: "Google Apps Script (HtmlService, CacheService), API do Google Sheets, JavaScript e Chart.js com rótulos de dados."
            }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="dg-passos">
        <h2 id="dg-passos" style={pyStyles.h2}>
          3. Passo a passo: da planilha ao painel
        </h2>
        <p style={pyStyles.lead}>Cada etapa traz, entre aspas, a ideia central em uma frase.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Construí em Apps Script o painel gerencial do inbound: ele cruza programação, fila em tempo real e histórico, aplica as
          regras do piso e mostra num só lugar aderência, AWT, estouros pendentes e backlog contra a capacidade de packing.&quot;
        </PitchBox>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="dg-regras">
        <h2 id="dg-regras" style={pyStyles.h2}>
          4. Regras de negócio
        </h2>
        <p style={pyStyles.lead}>As mesmas do painel original; só os dados são sintéticos.</p>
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

      <section className="card" style={pyStyles.card} aria-labelledby="dg-codigo">
        <h2 id="dg-codigo" style={pyStyles.h2}>
          5. Código (trechos)
        </h2>
        <p style={pyStyles.lead}>
          Projeto completo em <code>apps-script/dash-gerencial-inbound</code>. Planilhas, códigos de unidade e nomes de origem do original
          foram substituídos por dados fictícios.
        </p>
        <PyCodeTabs
          files={[
            { id: "regras", label: "Código.js · regras", code: codigoRegras },
            { id: "chamadas", label: "Index.html · chamadas (resumo)", code: codigoChamadas },
            { id: "indicadores", label: "Index.html · indicadores", code: codigoIndicadores }
          ]}
        />
      </section>
    </div>
  );
}
