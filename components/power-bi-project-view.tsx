"use client";

// Projeto Power BI: painel Last Mile (Entregas, Insucessos e OTIF) publicado com "Publicar na web".
// Números e trechos de código conferidos nos arquivos de power-bi/ (PBIP: TMDL + PBIR). Dados 100% sintéticos.
import type { CSSProperties, ReactNode } from "react";
import { ExecutiveSummary, StepList } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, pyStyles } from "@/components/python-case-ui";

// Acento em âmbar escuro: o amarelo da marca Power BI não tem contraste suficiente sobre branco.
const ACCENT = "#b45309";

export const POWER_BI_REPORT_URL =
  "https://app.powerbi.com/view?r=eyJrIjoiNTgxYWY2ZDQtODU1Yy00YWM4LTkwYTEtYzBlMzQwYzZjY2UyIiwidCI6IjY1OWNlMmI4LTA3MTQtNDE5OC04YzM4LWRjOWI2MGFhYmI1NyJ9";

type Passo = {
  title: string;
  tools: string[];
  items: ReactNode[];
  pitch: string;
};

const passos: Passo[] = [
  {
    title: "Problema de negócio e KPIs",
    tools: ["Definição de indicadores", "Metas por hub"],
    items: [
      <>Painel de Last Mile para acompanhar entregas, insucessos e OTIF por hub e transportadora.</>,
      <>
        KPIs: <strong>DS</strong> (Delivery Success, entregues ÷ despachados), <strong>OTD</strong> (no prazo), <strong>IF</strong>{" "}
        (In Full, completo) e <strong>OTIF</strong> (no prazo e completo ao mesmo tempo).
      </>,
      <>Metas: IF 98% e OTIF 94% para todos os hubs; DS de 95% a 97% e OTD de 92% a 95%, conforme o hub.</>
    ],
    pitch: "Defini os KPIs e as metas antes de abrir o Power BI, para o painel responder perguntas de negócio e não só mostrar números."
  },
  {
    title: "Projeto em PBIP versionado no Git",
    tools: ["Power BI Desktop", "PBIP", "TMDL", "PBIR", "Git"],
    items: [
      <>Salvo em formato PBIP em vez de .pbix: o projeto vira uma pasta de arquivos de texto.</>,
      <>Modelo semântico em TMDL: cada tabela e medida é um arquivo legível.</>,
      <>Relatório em PBIR: cada página e cada visual é um JSON, com diff por alteração no Git.</>
    ],
    pitch: "Tratei o relatório como código: modelo e visuais versionados em texto, com histórico de cada mudança."
  },
  {
    title: "Base sintética com Power Query (M) e DAX",
    tools: ["Power Query (M)", "DAX", "Tabelas calculadas"],
    items: [
      <>
        Dimensões em M com <code>#table</code>: 8 hubs em 4 regiões, 4 transportadoras, 6 motivos de insucesso e 8 desvios de OTIF (4 de OT e 4
        de IF).
      </>,
      <>
        Fato <code>fEntregas</code> em M com <code>List.Dates</code>, <code>List.Transform</code> e <code>List.Combine</code>: grão Data × Hub ×
        Transportadora, de 01/07/2026 a 20/12/2026 (173 dias × 8 × 4 = 5.536 linhas).
      </>,
      <>
        Ruído determinístico com a função <code>Rnd</code> (baseada em <code>Number.Sin</code>), sem <code>Number.Random</code>: os números não mudam a
        cada atualização.
      </>,
      <>Sazonalidade: volume ×1,30 a partir de 20/11 (Black Friday) e ×1,22 em dezembro, com queda de qualidade no pico.</>,
      <>
        Em DAX: <code>dCalendario</code> com <code>CALENDAR</code>, <code>ADDCOLUMNS</code> e <code>WEEKNUM(…, 21)</code> (semana ISO);{" "}
        <code>fInsucessos</code> e <code>fDesvios</code> com <code>GENERATE</code>, distribuindo o volume pelo peso de cada motivo ou desvio.
      </>
    ],
    pitch: "Gerei uma base sintética realista e estável, com sazonalidade de pico, para mostrar a modelagem sem expor dado de empresa."
  },
  {
    title: "Modelo dimensional (esquema estrela)",
    tools: ["Modelagem dimensional", "Relacionamentos 1:N"],
    items: [
      <>
        3 fatos (<code>fEntregas</code>, <code>fInsucessos</code>, <code>fDesvios</code>) e 5 dimensões (<code>dCalendario</code>, <code>dHub</code>,{" "}
        <code>dTransportadora</code>, <code>dMotivo</code>, <code>dDesvio</code>).
      </>,
      <>
        Tabela auxiliar <code>dComposicaoOTIF</code>, sem relacionamento, usada como eixo do gráfico de composição.
      </>,
      <>10 relacionamentos dimensão → fato (1:N). Calendário e hub são compartilhados, então o mesmo filtro vale para as 3 fatos.</>
    ],
    pitch: "Modelei em estrela, com dimensões compartilhadas entre 3 fatos, para cruzar entregas, insucessos e desvios com o mesmo filtro."
  },
  {
    title: "Medidas DAX: 55 medidas em 9 pastas",
    tools: ["DAX", "Pastas de exibição"],
    items: [
      <>Pastas: Volume, Qualidade, Produtividade, Custo, Metas, Tempo, Ranking, Insucessos e OTIF (24 medidas só de OTIF).</>,
      <>Meta do consolidado ponderada pelo volume de cada hub, não média simples.</>,
      <>Status em texto (&quot;Dentro da meta&quot;, &quot;Atenção (até 1 p.p. abaixo)&quot;, &quot;Fora da meta&quot;) e cor derivada do próprio status.</>,
      <>As funções usadas estão detalhadas na tabela abaixo.</>
    ],
    pitch: "A meta do consolidado é ponderada pelo volume de cada hub; assim o total reflete o peso real de cada unidade."
  },
  {
    title: "Relatório: 4 páginas e 62 visuais",
    tools: ["Cartões", "Matriz", "Combo", "Dispersão", "Rosca", "Segmentações"],
    items: [
      <>
        <strong>Visão Geral:</strong> cartões de KPI, tendência diária e matriz por hub.
      </>,
      <>
        <strong>Hubs e Transportadoras:</strong> combo volume × DS, dispersão custo × qualidade e tabela de ranking.
      </>,
      <>
        <strong>Insucessos:</strong> motivos em barras, composição 100% empilhada, tendência e matriz.
      </>,
      <>
        <strong>OTIF e Desvios:</strong> 11 cartões, rosca da composição do OTIF, barras de desvios de OT e IF, 5 linhas de tendência e matriz
        Região &gt; Hub.
      </>,
      <>
        Segmentações de Mês, Período, Região, Semana, Hub e Transportadora, com botão &quot;Limpar filtros&quot; (ação{" "}
        <code>ClearAllSlicers</code>). Tema escuro próprio nas 4 páginas.
      </>
    ],
    pitch: "Cada página responde a uma pergunta: como estamos, onde está o problema, por que falhou e quanto do OTIF se perde em prazo ou em completude."
  },
  {
    title: "Automação e validação",
    tools: ["Node.js", "powerbi-report-authoring-cli", "Power BI Modeling MCP"],
    items: [
      <>
        Gerador <code>gerar-relatorio.mjs</code> (Node.js) escreve os JSON PBIR das páginas: grade 1920×1080, paleta única e IDs fixos por hash
        SHA-1. Rodar de novo gera o mesmo resultado.
      </>,
      <>
        Validação com <code>powerbi-report-authoring-cli</code> (<code>validate</code>) contra o schema PBIR: último resultado, 0 erros.
      </>,
      <>Power BI Modeling MCP conectado ao Desktop para criar medidas e conferir resultados com consultas DAX.</>
    ],
    pitch: "Automatizei a geração do layout e validei contra o schema oficial: mudar o padrão visual das 4 páginas é rodar um script."
  },
  {
    title: "Publicação",
    tools: ["Power BI Service", "Publicar na web"],
    items: [
      <>Publicado com &quot;Publicar na web&quot;: o relatório abre interativo, sem login, e está incorporado no topo desta página.</>,
      <>O link é público; isso só é aceitável porque os dados são 100% sintéticos.</>
    ],
    pitch: "Publiquei o relatório interativo para qualquer pessoa explorar, sem depender de licença ou login."
  }
];

const funcoesDax: { tecnica: string; funcoes: string; onde: string }[] = [
  { tecnica: "Divisão segura", funcoes: "DIVIDE", onde: "DS %, OTD %, IF %, OTIF %, custo por pacote" },
  { tecnica: "Meta ponderada por volume", funcoes: "SUMX ( dHub, … * dHub[MetaDS] )", onde: "Meta DS %, Meta OTD %, Meta IF %, Meta OTIF %" },
  { tecnica: "Faixas de status", funcoes: "SWITCH ( TRUE (), … )", onde: "Status DS, Status OTIF" },
  { tecnica: "Cor por medida", funcoes: "SWITCH com cor hex", onde: "Cor Status DS/OTIF, sempre junto do texto do status" },
  {
    tecnica: "Inteligência de tempo",
    funcoes: "CALCULATE + DATEADD, TOTALMTD, EDATE / EOMONTH / DATESBETWEEN",
    onde: "Variação semana a semana, acumulado do mês, mês anterior no mesmo intervalo de dias"
  },
  { tecnica: "Ranking", funcoes: "RANKX + ALLSELECTED + ISINSCOPE", onde: "Ranking de hubs por DS e por OTIF" },
  { tecnica: "Participação no total", funcoes: "CALCULATE + REMOVEFILTERS", onde: "% do insucesso, % do desvio" },
  { tecnica: "Filtro sem perder contexto", funcoes: "KEEPFILTERS", onde: "Desvios OT, Desvios IF" },
  { tecnica: "Eixo dinâmico", funcoes: "SELECTEDVALUE sobre tabela auxiliar", onde: "Composição OTIF (OTIF, só OT, só IF, as duas falhas)" },
  { tecnica: "Variáveis", funcoes: "VAR … RETURN", onde: "Variações e composição, sem recalcular a mesma medida" }
];

const codigoMetas = String.raw`-- Meta de DS ponderada pelo volume despachado de cada hub.
Meta DS % =
DIVIDE (
    SUMX ( dHub, [Pacotes Despachados] * dHub[MetaDS] ),
    [Pacotes Despachados]
)

Status DS =
SWITCH (
    TRUE (),
    ISBLANK ( [DS %] ), BLANK (),
    [DS %] >= [Meta DS %], "Dentro da meta",
    [DS %] >= [Meta DS %] - 0.01, "Atenção (até 1 p.p. abaixo)",
    "Fora da meta"
)

Cor Status DS =
SWITCH ( [Status DS],
    "Dentro da meta", "#4ADE80",
    "Atenção (até 1 p.p. abaixo)", "#FBBF24",
    "Fora da meta", "#F87171" )`;

const codigoTempo = String.raw`DS % Semana Anterior = CALCULATE ( [DS %], DATEADD ( dCalendario[Data], -7, DAY ) )

-- DS atual menos DS da semana anterior, em pontos percentuais.
Variação DS WoW (p.p.) =
VAR Atual = [DS %]
VAR Anterior = [DS % Semana Anterior]
RETURN IF ( NOT ISBLANK ( Atual ) && NOT ISBLANK ( Anterior ), ( Atual - Anterior ) * 100 )

Entregues MTD = TOTALMTD ( [Pacotes Entregues], dCalendario[Data] )

Entregues Mês Anterior =
VAR Primeira = MIN ( dCalendario[Data] )
VAR Ultima = MAX ( dCalendario[Data] )
VAR InicioAnt = EDATE ( Primeira, -1 )
VAR FimAnt = IF ( Ultima = EOMONTH ( Ultima, 0 ), EOMONTH ( Ultima, -1 ), EDATE ( Ultima, -1 ) )
RETURN
    CALCULATE ( [Pacotes Entregues], DATESBETWEEN ( dCalendario[Data], InicioAnt, FimAnt ) )`;

const codigoOtif = String.raw`IF % = DIVIDE ( [Entregues Completos], [Pacotes Entregues] )
OTIF % = DIVIDE ( [Entregues OTIF], [Pacotes Entregues] )

Falhas OT e IF = [Pacotes Entregues] - [Entregues no Prazo] - [Entregues Completos] + [Entregues OTIF]

-- Eixo vem da tabela auxiliar dComposicaoOTIF (sem relacionamento).
Composição OTIF =
VAR Ambos = [Falhas OT e IF]
RETURN
    SWITCH (
        SELECTEDVALUE ( dComposicaoOTIF[Ordem] ),
        1, [Entregues OTIF],
        2, [Pacotes Entregues] - [Entregues no Prazo] - Ambos,
        3, [Pacotes Entregues] - [Entregues Completos] - Ambos,
        4, Ambos
    )

Desvios OT = CALCULATE ( [Desvios], KEEPFILTERS ( dDesvio[Tipo] = "OT" ) )
% do Desvio = DIVIDE ( [Desvios], CALCULATE ( [Desvios], REMOVEFILTERS ( dDesvio ) ) )

-- Posição do hub por DS entre os hubs visíveis (1 = melhor).
Ranking Hub DS =
IF (
    ISINSCOPE ( dHub[Hub] ),
    RANKX ( ALLSELECTED ( dHub[Hub] ), [DS %], , DESC, DENSE )
)`;

const codigoM = String.raw`// fEntregas (trecho): grão Data x Hub x Transportadora, dados determinísticos.
Inicio = #date(2026, 7, 1),
Fim = #date(2026, 12, 20),
Datas = List.Dates(Inicio, Duration.Days(Fim - Inicio) + 1, #duration(1, 0, 0, 0)),

// Pseudoaleatório determinístico em [0, 1)
Rnd = (s as number) as number =>
    let x = Number.Sin(s * 12.9898) * 43758.5453 in x - Number.RoundDown(x),

Linhas = List.Combine(List.Transform(Datas, (d) =>
    let
        n = Duration.Days(d - Inicio),
        dow = Date.DayOfWeek(d, Day.Monday),
        fatorDia = if dow = 6 then 0.45 else if dow = 5 then 0.80 else 1.0,
        pico = if Date.Month(d) = 11 and Date.Day(d) >= 20 then 1.30 else if Date.Month(d) = 12 then 1.22 else 1.0,
        tendencia = 1 + n * 0.0011
    in
        List.Combine(List.Transform(Hubs, (h) =>
            List.Transform(Transp, (t) =>
                let
                    seed = (n + 1) * 97 + h{3} * 13 + t{3} * 7,
                    r1 = Rnd(seed), ...
                    despachados = Number.Round(h{1} * t{1} * fatorDia * pico * tendencia * (0.90 + 0.20 * r1)),
                    ...
                    // OTIF: parte das falhas de OT e IF ocorre no mesmo pacote (sobreposição de 25% a 45%)
                    falhaOT = entregues - noPrazo, falhaIF = entregues - completos,
                    falhaAmbos = Number.Round(List.Min({falhaOT, falhaIF}) * (0.25 + 0.20 * r7)),
                    otif = entregues - falhaOT - falhaIF + falhaAmbos
                in
                    {d, h{0}, t{0}, despachados, entregues, noPrazo, ...}
            )
        ))
)),`;

const codigoCalendario = String.raw`dCalendario =
VAR Base = CALENDAR ( DATE ( 2026, 7, 1 ), DATE ( 2026, 12, 20 ) )
RETURN
    ADDCOLUMNS (
        Base,
        "Ano", YEAR ( [Date] ),
        "MesNum", MONTH ( [Date] ),
        "SemanaNum", WEEKNUM ( [Date], 21 ),
        "Semana", "W" & FORMAT ( WEEKNUM ( [Date], 21 ), "00" ),
        "InicioSemana", [Date] - WEEKDAY ( [Date], 2 ) + 1,
        "TipoDia", IF ( WEEKDAY ( [Date], 2 ) >= 6, "Fim de semana", "Dia útil" ),
        "Periodo", IF ( [Date] >= DATE ( 2026, 11, 20 ), "Pico (Black Friday e Natal)", "Operação regular" )
    )`;

const roteiroDemo = [
  "Visão Geral: mostre DS contra a meta, com o status em texto.",
  "Filtre Período = Pico (Black Friday e Natal) e mostre a queda de qualidade.",
  "Hubs e Transportadoras: aponte na dispersão o parceiro mais barato com pior DS.",
  "OTIF e Desvios: mostre na rosca quanto do OTIF se perde em prazo e em completude, e depois o principal desvio.",
  "Clique em \"Limpar filtros\"."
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

export default function PowerBiProjectView({ onBackToCapa }: { onBackToCapa?: () => void } = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Painel de Last Mile em Power BI para acompanhar entregas, insucessos e OTIF por hub e transportadora. Modelo em estrela com base
            sintética realista, medidas DAX com metas ponderadas por volume e relatório publicado na web, interativo e sem login.
          </>
        }
        highlights={[
          { label: "Relatório", value: "4 páginas", note: "62 visuais, tema escuro próprio" },
          { label: "Medidas DAX", value: "55 medidas", note: "9 pastas, 24 só de OTIF" },
          { label: "Modelo", value: "3 fatos + 5 dimensões", note: "10 relacionamentos 1:N" },
          { label: "Metas", value: "IF 98% · OTIF 94%", note: "DS e OTD por hub" }
        ]}
        kicker="Power BI · Modelagem dimensional · DAX"
        title="Last Mile: painel de Entregas e OTIF em Power BI"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="pbi-relatorio">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "12px", marginBottom: "12px" }}>
          <h2 id="pbi-relatorio" style={{ ...pyStyles.h2, margin: 0 }}>
            1. Relatório publicado (interativo)
          </h2>
          <a
            href={POWER_BI_REPORT_URL}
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
          Use as segmentações no topo de cada página e as abas de navegação do próprio relatório. Dados 100% sintéticos. Se o relatório não
          carregar aqui, use o botão &quot;Abrir em tela cheia&quot;.
        </p>
        {/* Proporção 16:9 do relatório + faixa de navegação do Power BI (~6% extra). */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9.6",
            background: "#0b1220",
            borderRadius: "8px",
            overflow: "hidden",
            border: "1px solid #1e293b"
          }}
        >
          <iframe
            allowFullScreen
            loading="lazy"
            src={POWER_BI_REPORT_URL}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
            title="Relatório Power BI Last Mile: Entregas, Insucessos e OTIF"
          />
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="pbi-resumo">
        <h2 id="pbi-resumo" style={pyStyles.h2}>
          2. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Acompanhar o Last Mile exige cruzar volume, qualidade e custo por hub e transportadora, e entender por que o OTIF fica abaixo da meta."
            },
            { label: "Solução", text: "Modelo em estrela com 55 medidas DAX e um relatório de 4 páginas, da visão geral ao detalhe dos desvios." },
            {
              label: "Resultado",
              text: "Relatório publicado e interativo, sem login, com status de meta em texto e o OTIF separado em falha de prazo e de completude."
            },
            { label: "Ferramentas", text: "Power BI Desktop (PBIP), Power Query (M), DAX, Node.js para o layout e Power BI Service." }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="pbi-passos">
        <h2 id="pbi-passos" style={pyStyles.h2}>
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

      <section className="card" style={pyStyles.card} aria-labelledby="pbi-dax">
        <h2 id="pbi-dax" style={pyStyles.h2}>
          4. Funções DAX por técnica
        </h2>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th scope="col" style={th}>
                  Técnica
                </th>
                <th scope="col" style={th}>
                  Funções
                </th>
                <th scope="col" style={th}>
                  Onde foi usada
                </th>
              </tr>
            </thead>
            <tbody>
              {funcoesDax.map((f) => (
                <tr key={f.tecnica}>
                  <th scope="row" style={{ ...td, fontWeight: 700, textAlign: "left", textTransform: "none", background: "transparent" }}>
                    {f.tecnica}
                  </th>
                  <td style={td}>
                    <code style={{ fontSize: "12px", color: "#7c2d12" }}>{f.funcoes}</code>
                  </td>
                  <td style={{ ...td, color: "#475569" }}>{f.onde}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="pbi-codigo">
        <h2 id="pbi-codigo" style={pyStyles.h2}>
          5. Código (trechos do projeto)
        </h2>
        <p style={pyStyles.lead}>Trechos copiados dos arquivos TMDL do modelo. Partes repetitivas do M foram abreviadas com &quot;...&quot;.</p>
        <PyCodeTabs
          files={[
            { id: "metas", label: "Metas e status.dax", code: codigoMetas },
            { id: "tempo", label: "Inteligência de tempo.dax", code: codigoTempo },
            { id: "otif", label: "OTIF e ranking.dax", code: codigoOtif },
            { id: "calendario", label: "dCalendario.dax", code: codigoCalendario },
            { id: "m", label: "fEntregas.pq", code: codigoM }
          ]}
        />
      </section>

      {/* Nota do apresentador: some quando o botão discreto do canto da tela oculta as notas. */}
      <section className="card presenter-only" style={pyStyles.card} aria-labelledby="pbi-apresentar">
        <h2 id="pbi-apresentar" style={pyStyles.h2}>
          6. Como apresentar
        </h2>
        <div style={pyStyles.grid(320)}>
          <div style={pyStyles.box}>
            <h3 style={pyStyles.boxTitle}>Fala de 30 segundos</h3>
            <p style={pyStyles.boxText}>
              &quot;Construí um painel de Last Mile em Power BI com dados sintéticos realistas: 3 fatos e 5 dimensões em estrela, 55 medidas DAX
              e 4 páginas. Destaques: metas ponderadas por volume, inteligência de tempo e a quebra do OTIF em falha de prazo e de completude. O
              projeto está em PBIP versionado no Git, e o layout é gerado e validado por script.&quot;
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
