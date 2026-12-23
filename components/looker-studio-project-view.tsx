"use client";

// Projeto Looker Studio: dashboard de logística (Performance de Entregas + Análise Operacional) sobre Google Sheets.
// Números conferidos na planilha de origem e no relatório publicado. Dados 100% sintéticos.
import type { CSSProperties, ReactNode } from "react";
import { ExecutiveSummary, StepList } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, pyStyles } from "@/components/python-case-ui";

// Azul-marinho do próprio dashboard: contraste alto sobre branco.
const ACCENT = "#1B2A4A";

export const LOOKER_REPORT_URL = "https://lookerstudio.google.com/reporting/856731bf-f46d-42b5-87e8-f1d34eede3cc";
const LOOKER_EMBED_URL = "https://lookerstudio.google.com/embed/reporting/856731bf-f46d-42b5-87e8-f1d34eede3cc/page/tEnnC";

type Passo = {
  title: string;
  tools: string[];
  items: ReactNode[];
  pitch: string;
};

const passos: Passo[] = [
  {
    title: "Problema de negócio e KPIs",
    tools: ["Definição de indicadores", "Gabarito de validação"],
    items: [
      <>Painel para acompanhar volume, custo de frete e prazo de entrega por transportadora e por estado de destino.</>,
      <>
        KPIs: <strong>Total de Pedidos</strong>, <strong>Custo Total de Frete</strong>, <strong>Tempo Médio de Entrega</strong>,{" "}
        <strong>Frete Médio por Pedido</strong>, <strong>Pedidos Atrasados</strong>, <strong>Taxa de Atraso</strong> e{" "}
        <strong>Estados Atendidos</strong>.
      </>,
      <>Antes de montar os gráficos, calculei na própria planilha o gabarito dos KPIs (200 pedidos, R$ 7.960,04 e 4,64 dias).</>
    ],
    pitch: "Calculei o resultado esperado antes de montar o painel, para validar cada KPI contra um número conhecido."
  },
  {
    title: "Base sintética no Google Sheets",
    tools: ["Python", "Google Sheets"],
    items: [
      <>
        200 pedidos de 01/11/2026 a 21/12/2026, com 7 colunas: <code>Pedido_ID</code>, <code>Data</code>, <code>Transportadora</code>,{" "}
        <code>Estado_Destino</code>, <code>Status_Entrega</code>, <code>Custo_Frete</code> e <code>Tempo_Entrega_Dias</code>.
      </>,
      <>5 transportadoras fictícias, cada uma com um fator de custo próprio, e 10 estados de destino.</>,
      <>Status: 124 No Prazo, 45 Atrasado e 31 Em Trânsito. O tempo de entrega depende do status (atrasados ficam entre 6 e 11 dias).</>,
      <>
        Gerada em Python com semente fixa (<code>random.seed(7)</code>): rodar de novo produz exatamente a mesma base.
      </>
    ],
    pitch: "Gerei uma base sintética reprodutível, com regras coerentes entre status e prazo, para mostrar o painel sem expor dado de empresa."
  },
  {
    title: "Fonte de dados no Looker Studio",
    tools: ["Conector Google Sheets", "Campo calculado", "Tipos de campo"],
    items: [
      <>Conector nativo do Google Sheets, com a primeira linha como cabeçalho.</>,
      <>
        <code>Custo_Frete</code> com tipo moeda (BRL), para o R$ e as 2 casas aparecerem em todos os gráficos.
      </>,
      <>
        Campo calculado <code>Taxa_Atraso</code> com tipo percentual (fórmula na seção de código).
      </>,
      <>Credencial do proprietário: quem abre o relatório vê os dados sem precisar de acesso à planilha.</>
    ],
    pitch: "Defini tipos e campos calculados na fonte, e não em cada gráfico; assim o formato é o mesmo em todo o relatório."
  },
  {
    title: "Página 1: Performance de Entregas",
    tools: ["Scorecards", "Barras", "Rosca", "Série temporal", "Tabela"],
    items: [
      <>3 KPIs no topo: Total de Pedidos, Custo Total de Frete e Tempo Médio de Entrega.</>,
      <>Barras de volume por transportadora, com rótulos de dados e ordem decrescente.</>,
      <>Rosca da distribuição por status, com percentual escrito em cada fatia.</>,
      <>Série temporal do custo de frete por dia e tabela detalhada com paginação (200 pedidos).</>,
      <>Filtros de período e de transportadora, que valem para a página inteira.</>
    ],
    pitch: "A primeira página responde \"como estamos\": volume, custo e prazo, com o detalhe de cada pedido logo abaixo."
  },
  {
    title: "Página 2: Análise Operacional",
    tools: ["Barras 100%", "Colunas", "Combo com eixo duplo", "Tabela com mapa de calor"],
    items: [
      <>4 KPIs: Frete Médio por Pedido, Pedidos Atrasados, Taxa de Atraso e Estados Atendidos.</>,
      <>Barras 100% empilhadas com a composição de status de cada transportadora.</>,
      <>Colunas com o tempo médio de entrega por transportadora (de 4,20 a 5,00 dias).</>,
      <>Combo diário: pedidos em barras (eixo esquerdo) e frete médio em linha (eixo direito).</>,
      <>Tabela por estado com mapa de calor em pedidos, frete total e tempo médio.</>
    ],
    pitch: "A segunda página responde \"onde está o problema\": qual transportadora atrasa mais e qual estado demora mais."
  },
  {
    title: "Montagem automatizada com MCP",
    tools: ["Claude Code", "MCP looker-studio", "Spec do relatório"],
    items: [
      <>
        Componentes descritos em um spec (posição, campos, agregação e estilo) e aplicados com <code>apply_report_spec</code>: a página 2 inteira
        levou 17 ações em uma única visita ao editor.
      </>,
      <>Grade fixa em 1200 × 900 px, com margens e espaçamentos de 20 px.</>,
      <>Conferência por screenshot e comparação dos KPIs com o gabarito calculado na planilha.</>,
      <>As limitações encontradas, como estilos que o painel não aceita, ficaram documentadas no roteiro de montagem.</>
    ],
    pitch: "Usei um agente com MCP para montar o relatório a partir de um spec; o layout é reproduzível e conferido contra o gabarito."
  },
  {
    title: "Acessibilidade das cores",
    tools: ["Contraste WCAG", "Paleta de status"],
    items: [
      <>Paleta de status igual nas 2 páginas: No Prazo #1B2A4A, Atrasado #C73A1D e Em Trânsito #5F6B78.</>,
      <>As 3 cores têm contraste de pelo menos 4,5:1 com texto branco. O laranja original (#EE4D2D) dava só 3,66:1 e ficou restrito às linhas.</>,
      <>Status nunca aparece só por cor: a legenda e os rótulos trazem o nome e o percentual.</>
    ],
    pitch: "Troquei o laranja da fatia \"Atrasado\" por um tom mais escuro para o rótulo branco ficar legível."
  },
  {
    title: "Publicação",
    tools: ["Compartilhamento por link", "Incorporação"],
    items: [
      <>Relatório compartilhado com &quot;qualquer pessoa com o link&quot;, só leitura, e incorporado no topo desta página.</>,
      <>O link aberto só é aceitável porque os dados são 100% sintéticos.</>
    ],
    pitch: "Publiquei o relatório interativo para qualquer pessoa explorar, sem login."
  }
];

const indicadores: { kpi: string; formula: string; valor: string }[] = [
  { kpi: "Total de Pedidos", formula: "COUNT_DISTINCT(Pedido_ID)", valor: "200" },
  { kpi: "Custo Total de Frete", formula: "SUM(Custo_Frete), tipo moeda BRL", valor: "R$ 7.960,04" },
  { kpi: "Tempo Médio de Entrega", formula: "AVG(Tempo_Entrega_Dias)", valor: "4,64 dias" },
  { kpi: "Frete Médio por Pedido", formula: "AVG(Custo_Frete)", valor: "R$ 39,80" },
  { kpi: "Pedidos Atrasados", formula: "COUNT(Pedido_ID) com filtro Status_Entrega = \"Atrasado\"", valor: "45" },
  { kpi: "Taxa de Atraso", formula: "Campo calculado Taxa_Atraso, tipo percentual", valor: "22,50%" },
  { kpi: "Estados Atendidos", formula: "COUNT_DISTINCT(Estado_Destino)", valor: "10" }
];

const codigoTaxa = String.raw`// Campo calculado na fonte de dados (tipo: Percentual)
Taxa_Atraso =
SUM(CASE WHEN Status_Entrega = "Atrasado" THEN 1 ELSE 0 END)
  / COUNT(Pedido_ID)

// Resultado no período completo: 45 / 200 = 22,50%`;

const codigoBase = String.raw`# Geração da base sintética (semente fixa: mesma base a cada execução)
import random, datetime as dt

random.seed(7)
# Fator de custo de cada transportadora fictícia
transp = {"Rota Azul Log": 1.00, "ViaNorte Cargas": 1.10, "Sul Express": 0.95,
          "Entrega Certa": 1.05, "Trilha Fretes": 0.90}
ufs = ["SP", "RJ", "MG", "PR", "RS", "SC", "BA", "PE", "CE", "GO"]
# Pesos dos status: 62% no prazo, 23% atrasado, 15% em trânsito
status = ["No Prazo"] * 62 + ["Atrasado"] * 23 + ["Em Trânsito"] * 15

inicio = dt.date(2026, 11, 1)
for i in range(1, 201):
    data = inicio + dt.timedelta(days=random.randint(0, 50))
    t = random.choice(list(transp))
    uf = random.choice(ufs)
    s = random.choice(status)
    frete = round(random.uniform(18, 62) * transp[t], 2)
    # O prazo depende do status: atrasados ficam entre 6 e 11 dias
    if s == "No Prazo":
        dias = random.randint(2, 6)
    elif s == "Atrasado":
        dias = random.randint(6, 11)
    else:
        dias = random.randint(1, 5)
    linha = [f"PED-{i:04d}", data.isoformat(), t, uf, s, frete, dias]
    ...`;

const codigoSpec = String.raw`// Trecho do spec aplicado com apply_report_spec (página 2)
{
  "calculated_fields": [
    { "name": "Taxa_Atraso",
      "formula": "SUM(CASE WHEN Status_Entrega = \"Atrasado\" THEN 1 ELSE 0 END) / COUNT(Pedido_ID)" }
  ],
  "pages": [{
    "name": "Análise Operacional",
    "components": [
      { "component": "chart", "type": "stacked_100_bar",
        "title": "Status de Entrega por Transportadora",
        "layout": { "x": 20, "y": 195, "width": 570, "height": 320 },
        "dimensions": ["Transportadora"], "breakdown": "Status_Entrega",
        "metrics": [{ "field": "Pedido_ID", "aggregation": "count", "label": "Pedidos" }],
        "value_colors": { "Atrasado": "#C73A1D", "No Prazo": "#1B2A4A", "Em Trânsito": "#5F6B78" } },
      { "component": "chart", "type": "time_series",
        "title": "Pedidos e Frete Médio por Dia",
        "dimensions": ["Data"],
        "metrics": [
          { "field": "Pedido_ID", "aggregation": "count", "label": "Pedidos" },
          { "field": "Custo_Frete", "aggregation": "avg", "label": "Frete médio" } ],
        "series": [
          { "metric": "Pedidos", "type": "bars", "axis": "left", "color": "#1B2A4A" },
          { "metric": "Frete médio", "type": "line", "axis": "right", "color": "#EE4D2D" } ] }
      ...
    ]
  }]
}`;

const roteiroDemo = [
  "Página 1: mostre os 3 KPIs e a rosca, com 22,5% dos pedidos atrasados.",
  "Filtre Transportadora = ViaNorte Cargas e mostre os KPIs mudando junto com os gráficos.",
  "Página 2: nas barras 100%, aponte a ViaNorte Cargas com a maior fatia de atraso (27,7%).",
  "Na tabela por estado, mostre PE com o maior tempo médio (5,43 dias).",
  "Filtre um estado em UF e mostre o combo diário de pedidos e frete médio."
];

// Neutraliza as regras globais de table/th/td (min-width 960px, caixa alta, fundo) nesta página.
const th: CSSProperties = {
  padding: "10px 12px",
  fontSize: "12px",
  fontWeight: 700,
  color: "#334155",
  textAlign: "left",
  textTransform: "none",
  background: "#f1f5f9",
  borderBottom: "1px solid #e2e8f0",
  whiteSpace: "nowrap"
};
const td: CSSProperties = { padding: "10px 12px", fontSize: "12.5px", color: "#0f172a", borderBottom: "1px solid #e2e8f0", verticalAlign: "top" };

export default function LookerStudioProjectView({ onBackToCapa }: { onBackToCapa?: () => void } = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Dashboard de logística em Looker Studio sobre Google Sheets: volume, custo de frete e prazo de entrega por transportadora e por
            estado. Duas páginas, KPIs conferidos contra um gabarito calculado na planilha, paleta acessível e relatório publicado, interativo e
            sem login.
          </>
        }
        highlights={[
          { label: "Relatório", value: "2 páginas", note: "15 visuais e 4 filtros" },
          { label: "Base", value: "200 pedidos", note: "5 transportadoras, 10 estados" },
          { label: "Taxa de atraso", value: "22,50%", note: "campo calculado na fonte" },
          { label: "Montagem", value: "MCP + spec", note: "17 ações em uma visita ao editor" }
        ]}
        kicker="Looker Studio · Google Sheets · Automação com MCP"
        title="Logística: Performance de Entregas em Looker Studio"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="lks-relatorio">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "12px", marginBottom: "12px" }}>
          <h2 id="lks-relatorio" style={{ ...pyStyles.h2, margin: 0 }}>
            1. Relatório publicado (interativo)
          </h2>
          <a
            href={LOOKER_REPORT_URL}
            rel="noopener noreferrer"
            style={{
              fontSize: "13px",
              fontWeight: 700,
              color: "#ffffff",
              background: ACCENT,
              padding: "8px 14px",
              borderRadius: "6px",
              textDecoration: "none"
            }}
            target="_blank"
          >
            Abrir em tela cheia ↗
          </a>
        </div>
        <p style={{ ...pyStyles.lead, margin: "0 0 14px" }}>
          Use os filtros no topo de cada página e a navegação entre as 2 páginas do relatório. Dados 100% sintéticos. Se o relatório não carregar
          aqui, use o botão &quot;Abrir em tela cheia&quot;.
        </p>
        {/* Canvas de 1200 x 900 px (4:3); a faixa de navegação das páginas fica à esquerda e cabe na mesma proporção. */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "4 / 3",
            background: "#ffffff",
            borderRadius: "8px",
            overflow: "hidden",
            border: "1px solid #e2e8f0"
          }}
        >
          <iframe
            allowFullScreen
            loading="lazy"
            // Mesmo sandbox do código de incorporação oficial do Looker Studio.
            sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            src={LOOKER_EMBED_URL}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
            title="Relatório Looker Studio: Dashboard Logística, Performance de Entregas e Análise Operacional"
          />
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lks-resumo">
        <h2 id="lks-resumo" style={pyStyles.h2}>
          2. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Acompanhar entregas exige ver volume, custo e prazo juntos, e descobrir qual transportadora ou estado puxa o atraso."
            },
            { label: "Solução", text: "Dashboard de 2 páginas no Looker Studio sobre Google Sheets, com 7 KPIs, filtros e um campo calculado de taxa de atraso." },
            {
              label: "Resultado",
              text: "Relatório publicado e interativo, sem login, com KPIs conferidos contra o gabarito e cores de status com contraste acessível."
            },
            { label: "Ferramentas", text: "Python (base sintética), Google Sheets, Looker Studio e Claude Code com o MCP looker-studio." }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lks-passos">
        <h2 id="lks-passos" style={pyStyles.h2}>
          3. Como foi construído: passo a passo
        </h2>
        <p style={pyStyles.lead}>Cada etapa lista as ferramentas usadas, o que foi feito e, entre aspas, a ideia central em uma frase.</p>
        <StepList
          accent={ACCENT}
          steps={passos.map((p) => ({
            title: p.title,
            tools: p.tools,
            pitch: p.pitch,
            detail: (
              <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "4px" }}>
                {p.items.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            )
          }))}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lks-kpis">
        <h2 id="lks-kpis" style={pyStyles.h2}>
          4. Indicadores: fórmula e valor conferido
        </h2>
        <p style={pyStyles.lead}>Valores do período completo (01/11 a 21/12/2026), iguais ao gabarito calculado na planilha.</p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th scope="col" style={th}>
                  Indicador
                </th>
                <th scope="col" style={th}>
                  Fórmula ou agregação
                </th>
                <th scope="col" style={{ ...th, textAlign: "right" }}>
                  Valor
                </th>
              </tr>
            </thead>
            <tbody>
              {indicadores.map((k) => (
                <tr key={k.kpi}>
                  <th scope="row" style={{ ...td, fontWeight: 700, textAlign: "left", textTransform: "none", background: "transparent" }}>
                    {k.kpi}
                  </th>
                  <td style={td}>
                    <code style={{ fontSize: "12px", color: "#1e3a8a" }}>{k.formula}</code>
                  </td>
                  <td style={{ ...td, textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>{k.valor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="lks-codigo">
        <h2 id="lks-codigo" style={pyStyles.h2}>
          5. Código (trechos do projeto)
        </h2>
        <p style={pyStyles.lead}>Campo calculado da fonte, geração da base e um trecho do spec da página 2. Partes repetitivas foram abreviadas com &quot;...&quot;.</p>
        <PyCodeTabs
          files={[
            { id: "taxa", label: "Taxa_Atraso (campo calculado)", code: codigoTaxa },
            { id: "base", label: "gerar_base.py", code: codigoBase },
            { id: "spec", label: "spec-pagina-2.json", code: codigoSpec }
          ]}
        />
      </section>

      {/* Nota do apresentador: some quando o botão discreto do canto da tela oculta as notas. */}
      <section className="card presenter-only" style={pyStyles.card} aria-labelledby="lks-apresentar">
        <h2 id="lks-apresentar" style={pyStyles.h2}>
          6. Como apresentar
        </h2>
        <div style={pyStyles.grid(320)}>
          <div style={pyStyles.box}>
            <h3 style={pyStyles.boxTitle}>Fala de 30 segundos</h3>
            <p style={pyStyles.boxText}>
              &quot;Montei um dashboard de logística no Looker Studio sobre Google Sheets, com 200 pedidos sintéticos. São 2 páginas: a primeira
              mostra volume, custo e prazo; a segunda mostra onde está o atraso, por transportadora e por estado. Conferi os KPIs contra um
              gabarito calculado na planilha, ajustei as cores para contraste acessível e montei o relatório a partir de um spec, com um agente
              e o MCP do Looker Studio.&quot;
            </p>
          </div>
          <div style={pyStyles.box}>
            <h3 style={pyStyles.boxTitle}>Roteiro da demonstração ao vivo</h3>
            <ol style={{ margin: "6px 0 0", paddingLeft: "18px", display: "grid", gap: "4px" }}>
              {roteiroDemo.map((r) => (
                <li key={r} style={pyStyles.boxText}>
                  {r}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
