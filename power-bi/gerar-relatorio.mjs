// Gerador determinístico do relatório PBIR "portfolio-logistica" (Last Mile).
// Uso (na pasta power-bi): node gerar-relatorio.mjs portfolio-logistica.Report [paginas: 1,2,3,4]
// Rode com o Power BI Desktop fechado (ou sem alterações pendentes e depois recarregue).
// Ao salvar, o Desktop remove o "$schema" do .pbip e do definition.pbir; recoloque antes do validate.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const REPORT = process.argv[2];
const PAGINAS = (process.argv[3] || "1,2,3,4").split(",").map(Number);
if (!REPORT || !fs.existsSync(path.join(REPORT, "definition.pbir"))) {
  console.error("Informe a pasta .Report válida.");
  process.exit(1);
}
const DEF = path.join(REPORT, "definition");
const VC_SCHEMA = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.9.0/schema.json";
const W = 1920, H = 1080, M = 24, G = 16;

// ---------- utilitários ----------
const hex = (key, n = 20) => crypto.createHash("sha1").update(key).digest("hex").slice(0, n);
const writeJson = (p, obj) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n", "utf8"); };
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const str = (s) => ({ expr: { Literal: { Value: `'${String(s).replace(/'/g, "''")}'` } } });
const num = (n) => ({ expr: { Literal: { Value: `${n}D` } } });
const bool = (b) => ({ expr: { Literal: { Value: b ? "true" : "false" } } });
const color = (c) => ({ solid: { color: { expr: { Literal: { Value: `'${c}'` } } } } });
const MED = "_Medidas";
const measureExpr = (m) => ({ Measure: { Expression: { SourceRef: { Entity: MED } }, Property: m } });
const columnExpr = (t, c) => ({ Column: { Expression: { SourceRef: { Entity: t } }, Property: c } });
const pm = (m) => ({ field: measureExpr(m), queryRef: `${MED}.${m}`, nativeQueryRef: m });
const pc = (t, c) => ({ field: columnExpr(t, c), queryRef: `${t}.${c}`, nativeQueryRef: c });
const ref = (m) => `${MED}.${m}`;

// Paleta escura única do relatório (mesma da página OTIF e Desvios).
const C = {
  ink: "#E2E8F0", slate: "#94A3B8", muted: "#94A3B8", line: "#1F2A44", canvas: "#0B1220",
  blue: "#60A5FA", teal: "#22D3EE", red: "#F87171", headBg: "#16213A", card: "#111A2E"
};

function titleVco(text, sub) {
  const v = {
    title: [{ properties: { show: bool(true), text: str(text), fontSize: num(13), bold: bool(true), fontColor: color(C.ink) } }],
    subTitle: [{ properties: sub ? { show: bool(true), text: str(sub), fontSize: num(10), fontColor: color(C.muted) } : { show: bool(false) } }],
    background: [{ properties: { show: bool(true), color: color(C.card), transparency: num(0) } }],
    border: [{ properties: { show: bool(true), color: color(C.line), radius: num(10), width: num(1) } }]
  };
  return v;
}

function visual(pageKey, key, pos, z, visualBody) {
  const name = hex(`${pageKey}/${key}`);
  // Matrizes com cores próprias precisam do estilo predefinido "None", senão o preset pinta linhas claras.
  if (visualBody.visualType === "pivotTable" || visualBody.visualType === "tableEx") {
    visualBody.visualContainerObjects = { ...(visualBody.visualContainerObjects || {}), stylePreset: [{ properties: { name: str("None") } }] };
  }
  return { name, json: { $schema: VC_SCHEMA, name, position: { x: pos[0], y: pos[1], z, width: pos[2], height: pos[3], tabOrder: z }, visual: visualBody } };
}

// ---------- cabeçalho padrão (título, subtítulo e segmentações sincronizadas) ----------
function textbox(text, size, colorHex, weight) {
  return {
    visualType: "textbox",
    objects: { general: [{ properties: { paragraphs: [{ textRuns: [{ value: text, textStyle: { fontFamily: weight === "bold" ? "Segoe UI Semibold" : "Segoe UI", fontSize: `${size}px`, color: colorHex } }], horizontalTextAlignment: "left" }] } }] },
    visualContainerObjects: {
      background: [{ properties: { show: bool(false) } }],
      border: [{ properties: { show: bool(false) } }],
      padding: [{ properties: { top: num(0), bottom: num(0), left: num(0), right: num(0) } }]
    }
  };
}

function slicer(table, column, label) {
  return {
    visualType: "slicer",
    syncGroup: { groupName: `Sync_${column}`, fieldChanges: true, filterChanges: true },
    query: { queryState: { Values: { projections: [pc(table, column)] } } },
    objects: {
      data: [{ properties: { mode: str("Dropdown") } }],
      header: [{ properties: { show: bool(true), text: str(label), textSize: num(10), fontColor: color(C.slate) } }],
      items: [{ properties: { textSize: num(10), fontColor: color(C.ink), background: color(C.headBg) } }]
    },
    visualContainerObjects: {
      padding: [{ properties: { top: num(8), bottom: num(8), left: num(8), right: num(8) } }],
      title: [{ properties: { show: bool(false) } }],
      background: [{ properties: { show: bool(true), color: color(C.card), transparency: num(0) } }],
      border: [{ properties: { show: bool(true), color: color(C.line), radius: num(10), width: num(1) } }]
    }
  };
}

function header(pageKey, titulo, subtitulo) {
  const out = [];
  out.push(visual(pageKey, "titulo", [M, 16, 1120, 48], 100, textbox(titulo, 28, C.ink, "bold")));
  out.push(visual(pageKey, "subtitulo", [M, 68, 1120, 28], 200, textbox(subtitulo, 14, C.muted)));
  // Segmentações alinhadas à direita: Mês, Região, Período (8px grid, h=80 com padding 8/8)
  const wPer = 264, wReg = 216, wMes = 160, y = 16, h = 80;
  const xPer = W - M - wPer, xReg = xPer - G - wReg, xMes = xReg - G - wMes;
  out.push(visual(pageKey, "slc-mes", [xMes, y, wMes, h], 300, slicer("dCalendario", "Mes", "Mês")));
  out.push(visual(pageKey, "slc-regiao", [xReg, y, wReg, h], 400, slicer("dHub", "Regiao", "Região")));
  out.push(visual(pageKey, "slc-periodo", [xPer, y, wPer, h], 500, slicer("dCalendario", "Periodo", "Período")));
  return out;
}

const growToFit = (extra = {}) => ({
  columnHeaders: [{ properties: { columnAdjustment: str("growToFit"), autoSizeColumnWidth: bool(true), bold: bool(true), fontColor: color(C.slate), backColor: color(C.headBg), fontSize: num(10) } }],
  values: [{ properties: { fontSize: num(11), fontColorPrimary: color(C.ink), backColorPrimary: color(C.card), fontColorSecondary: color(C.ink), backColorSecondary: color(C.headBg) } }],
  rowHeaders: [{ properties: { fontColor: color(C.ink), backColor: color(C.card), fontSize: num(11) } }],
  columnTotal: [{ properties: { fontColor: color(C.ink), backColor: color(C.headBg), bold: bool(true) } }],
  rowTotal: [{ properties: { fontColor: color(C.ink), backColor: color(C.headBg), bold: bool(true) } }],
  grid: [{ properties: { gridHorizontalColor: color(C.line), gridVerticalColor: color(C.line), outlineColor: color(C.line) } }],
  ...extra
});

const TOP = 112; // primeira linha de conteúdo abaixo do cabeçalho
const BOTTOM = H - M;

// ---------- Página 1: Visão Geral ----------
function pagina1(pageKey) {
  const v = header(pageKey, "Last Mile · Visão Geral", "Entregas, qualidade (DS e OTD) e custo por pacote · dados sintéticos · 01/07 a 20/12/2026");
  const cardH = 104;
  v.push(visual(pageKey, "kpis", [M, TOP, W - 2 * M, cardH], 1000, {
    visualType: "cardVisual",
    query: { queryState: { Data: { projections: ["Pacotes Entregues", "DS %", "Variação DS WoW (p.p.)", "OTD %", "Custo por Pacote Entregue"].map(pm) } } },
    objects: {
      value: [{ properties: { fontSize: num(28), fontColor: color(C.ink), labelDisplayUnits: num(1) }, selector: { id: "default" } }],
      label: [{ properties: { fontSize: num(14), fontColor: color(C.muted) }, selector: { id: "default" } }],
      fillCustom: [{ properties: { show: bool(true), fillColor: color(C.card), transparency: num(0) }, selector: { id: "default" } }],
      cardCalloutArea: [{ properties: { show: bool(true), backgroundFillColor: color(C.card), backgroundTransparency: num(0) } }],
      padding: [{ properties: { paddingUniform: num(8) }, selector: { id: "default" } }],
      layout: [{ properties: { paddingUniform: num(0) }, selector: { id: "default" } }]
    },
    visualContainerObjects: {
      padding: [{ properties: { top: num(8), bottom: num(8), left: num(8), right: num(8) }, selector: { id: "default" } }],
      spacing: [{ properties: { customizeSpacing: bool(true), verticalSpacing: num(2) }, selector: { id: "default" } }],
      title: [{ properties: { show: bool(false) } }]
    }
  }));
  const y2 = TOP + cardH + G, h2 = BOTTOM - y2, wLine = 1008;
  v.push(visual(pageKey, "linha-dsr", [M, y2, wLine, h2], 2000, {
    visualType: "lineChart",
    query: { queryState: { Category: { projections: [pc("dCalendario", "Data")] }, Y: { projections: [pm("DS %"), pm("Meta DS %")] } } },
    objects: {
      dataPoint: [
        { properties: { fill: color(C.blue) }, selector: { metadata: ref("DS %") } },
        { properties: { fill: color(C.ink) }, selector: { metadata: ref("Meta DS %") } }
      ],
      lineStyles: [
        { properties: { strokeWidth: num(2) } },
        { properties: { lineStyle: str("dashed"), strokeWidth: num(2) }, selector: { metadata: ref("Meta DS %") } }
      ],
      valueAxis: [{ properties: { start: num(0.9), end: num(1) } }],
      legend: [{ properties: { show: bool(true), position: str("Top") } }]
    },
    visualContainerObjects: titleVco("DS % diário x Meta DS %", "Meta ponderada pelo volume de cada hub · eixo a partir de 90%")
  }));
  const xTab = M + wLine + G;
  v.push(visual(pageKey, "tabela-hubs", [xTab, y2, W - M - xTab, h2], 3000, {
    visualType: "pivotTable",
    query: {
      queryState: {
        Rows: { projections: [pc("dHub", "Hub")] },
        Values: { projections: ["Ranking Hub DS", "Pacotes Entregues", "DS %", "Status DS", "OTD %"].map(pm) }
      },
      sortDefinition: { sort: [{ field: measureExpr("DS %"), direction: "Descending" }], isDefaultSort: false }
    },
    objects: growToFit({
      values: [
        { properties: { fontSize: num(11), fontColorPrimary: color(C.ink), backColorPrimary: color(C.card), fontColorSecondary: color(C.ink), backColorSecondary: color(C.headBg) } },
        { properties: { fontColor: { solid: { color: { expr: measureExpr("Cor Status DS") } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }], metadata: ref("Status DS") } }
      ]
    }),
    visualContainerObjects: titleVco("Ranking de hubs por DS", "Status em texto e cor: dentro da meta, atenção (até 1 p.p. abaixo) ou fora da meta")
  }));
  return v;
}

// ---------- Página 2: Hubs e Transportadoras ----------
function pagina2(pageKey) {
  const v = header(pageKey, "Last Mile · Hubs e Transportadoras", "DS contra a meta de cada hub, custo x qualidade por transportadora e produtividade de rotas");
  const hCombo = 432;
  v.push(visual(pageKey, "combo-dsr-hub", [M, TOP, W - 2 * M, hCombo], 1000, {
    visualType: "lineClusteredColumnComboChart",
    query: {
      queryState: {
        Category: { projections: [pc("dHub", "Hub")] },
        Y: { projections: [pm("DS %")] },
        Y2: { projections: [pm("Meta DS %")] },
        Tooltips: { projections: [pm("Status DS"), pm("Gap DS (p.p.)")] }
      },
      sortDefinition: { sort: [{ field: measureExpr("DS %"), direction: "Descending" }], isDefaultSort: false }
    },
    objects: {
      dataPoint: [
        // Regra por valor em dataPoint.fill não aceita metadata (falha silenciosa); a linha Meta segue estática pela entrada abaixo.
        { properties: { fill: { solid: { color: { expr: measureExpr("Cor Status DS") } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }] } },
        { properties: { fill: color(C.ink) }, selector: { metadata: ref("Meta DS %") } }
      ],
      valueAxis: [{ properties: { start: num(0.9), end: num(1), secShow: bool(false), secStart: num(0.9), secEnd: num(1) } }],
      lineStyles: [{ properties: { strokeShow: bool(false), showMarker: bool(true), markerShape: str("longDash"), markerSize: num(14), markerColor: color(C.ink) } }],
      labels: [
        // Rótulo no meio da coluna: no topo colidia com o traço da meta.
        { properties: { show: bool(true), fontSize: num(10), color: color(C.canvas), labelPosition: str("InsideCenter"), enableBackground: bool(false) } },
        { properties: { showSeries: bool(false) }, selector: { metadata: ref("Meta DS %") } }
      ],
      legend: [{ properties: { show: bool(true), position: str("Top") } }]
    },
    visualContainerObjects: titleVco("DS % por hub x Meta DS %", "Verde: dentro da meta · Âmbar: até 1 p.p. abaixo · Vermelho: fora da meta · status também na dica de ferramenta · eixo a partir de 90%")
  }));
  const y2 = TOP + hCombo + G, h2 = BOTTOM - y2, half = (W - 2 * M - G) / 2;
  v.push(visual(pageKey, "dispersao-transp", [M, y2, half, h2], 2000, {
    visualType: "scatterChart",
    query: {
      queryState: {
        Category: { projections: [pc("dTransportadora", "Transportadora")] },
        X: { projections: [pm("Custo por Pacote Entregue")] },
        Y: { projections: [pm("DS %")] },
        Size: { projections: [pm("Pacotes Entregues")] }
      }
    },
    objects: {
      categoryLabels: [{ properties: { show: bool(true), fontSize: num(10), color: color(C.ink) } }],
      xAxisReferenceLine: [{ properties: { show: bool(true), displayName: str("Média CPP"), value: { expr: measureExpr("Custo por Pacote Entregue") }, lineColor: color(C.muted), style: str("dashed"), dataLabelShow: bool(false) }, selector: { id: "1" } }],
      y1AxisReferenceLine: [{ properties: { show: bool(true), displayName: str("Média DS"), value: { expr: measureExpr("DS %") }, lineColor: color(C.muted), style: str("dashed"), dataLabelShow: bool(false) }, selector: { id: "1" } }],
      legend: [{ properties: { show: bool(false) } }]
    },
    visualContainerObjects: titleVco("Custo por pacote x DS % por transportadora", "Tamanho da bolha: pacotes entregues · linhas tracejadas: média do recorte")
  }));
  // Tabela simples (Região e Hub como colunas): a matriz Região > Hub não reabria expandida no Desktop.
  v.push(visual(pageKey, "tabela-regiao-hub", [M + half + G, y2, half, h2], 3000, {
    visualType: "tableEx",
    query: {
      queryState: {
        Values: { projections: [pc("dHub", "Regiao"), pc("dHub", "Hub"), ...["Pacotes por Rota", "Km por Rota", "Custo por Pacote Entregue"].map(pm)] }
      },
      sortDefinition: { sort: [{ field: columnExpr("dHub", "Regiao"), direction: "Ascending" }, { field: columnExpr("dHub", "Hub"), direction: "Ascending" }], isDefaultSort: false }
    },
    objects: {
      columnHeaders: growToFit().columnHeaders,
      values: growToFit().values,
      grid: growToFit().grid,
      total: [{ properties: { fontColor: color(C.ink), backColor: color(C.headBg), bold: bool(true) } }]
    },
    visualContainerObjects: titleVco("Produtividade e custo de rotas por região e hub", "Ordenado por região e hub")
  }));
  return v;
}

// ---------- Página 3: Insucessos ----------
function pagina3(pageKey) {
  const v = header(pageKey, "Last Mile · Insucessos", "Motivos de insucesso, responsabilidade e evolução semanal da taxa de insucesso");
  const hTop = 464, half = (W - 2 * M - G) / 2;
  v.push(visual(pageKey, "barras-motivo", [M, TOP, half, hTop], 1000, {
    visualType: "clusteredBarChart",
    query: {
      queryState: { Category: { projections: [pc("dMotivo", "Motivo")] }, Y: { projections: [pm("% do Insucesso")] } },
      sortDefinition: { sort: [{ field: measureExpr("% do Insucesso"), direction: "Descending" }], isDefaultSort: false }
    },
    objects: {
      dataPoint: [{ properties: { defaultColor: color(C.blue) } }],
      labels: [{ properties: { show: bool(true), fontSize: num(10), color: color(C.ink) } }],
      legend: [{ properties: { show: bool(false) } }]
    },
    visualContainerObjects: titleVco("% do insucesso por motivo")
  }));
  v.push(visual(pageKey, "colunas-periodo", [M + half + G, TOP, half, hTop], 2000, {
    visualType: "hundredPercentStackedColumnChart",
    query: {
      queryState: {
        Category: { projections: [pc("dCalendario", "Periodo")] },
        Series: { projections: [pc("dMotivo", "Responsabilidade")] },
        Y: { projections: [pm("% do Insucesso")] }
      }
    },
    objects: {
      // Mesmas cores das roscas da página OTIF (Cliente rosa); rótulo escuro sobre cores vivas.
      dataPoint: [["Cliente", "#F472B6"], ["Operação", "#60A5FA"], ["Externo", "#A78BFA"]].map(([r, cor]) => ({ properties: { fill: color(cor) }, selector: scope("dMotivo", "Responsabilidade", r) })),
      labels: [{ properties: { show: bool(true), fontSize: num(10), color: color(C.canvas), labelPrecision: num(1) } }],
      legend: [{ properties: { show: bool(true), position: str("Top") } }]
    },
    visualContainerObjects: titleVco("Responsabilidade do insucesso por período", "Participação de cliente, operação e fatores externos (soma 100% por período)")
  }));
  const y2 = TOP + hTop + G, h2 = BOTTOM - y2, wTab = 600;
  v.push(visual(pageKey, "tabela-resp", [M, y2, wTab, h2], 3000, {
    visualType: "pivotTable",
    query: {
      queryState: { Rows: { projections: [pc("dMotivo", "Responsabilidade")] }, Values: { projections: ["Insucessos por Motivo", "% do Insucesso"].map(pm) } },
      sortDefinition: { sort: [{ field: measureExpr("Insucessos por Motivo"), direction: "Descending" }], isDefaultSort: false }
    },
    objects: growToFit(),
    visualContainerObjects: titleVco("Insucessos por responsabilidade")
  }));
  v.push(visual(pageKey, "linha-semana", [M + wTab + G, y2, W - 2 * M - wTab - G, h2], 4000, {
    visualType: "lineChart",
    query: { queryState: { Category: { projections: [pc("dCalendario", "Semana")] }, Y: { projections: [pm("Taxa de Insucesso %")] } } },
    objects: {
      dataPoint: [{ properties: { fill: color(C.red) }, selector: { metadata: ref("Taxa de Insucesso %") } }],
      lineStyles: [{ properties: { strokeWidth: num(2), showMarker: bool(true), markerSize: num(4) } }],
      labels: [{ properties: { show: bool(true), fontSize: num(9), color: color(C.ink) } }],
      legend: [{ properties: { show: bool(false) } }]
    },
    visualContainerObjects: titleVco("Taxa de insucesso % por semana")
  }));
  return v;
}

// ---------- Página 4: OTIF (tema escuro só nesta página) ----------
const D = {
  canvas: "#0B1220", card: "#111A2E", border: "#1F2A44", head: "#16213A", text: "#E2E8F0", muted: "#94A3B8",
  ot: "#60A5FA", inf: "#A78BFA", otif: "#22D3EE", meta: "#94A3B8", btn: "#1D4ED8",
  ok: "#4ADE80", warn: "#FBBF24", bad: "#F87171", pink: "#F472B6"
};
const int = (n) => ({ expr: { Literal: { Value: `${n}L` } } });
const idDef = { id: "default" };
const scope = (t, c, v) => ({ data: [{ scopeId: { Comparison: { ComparisonKind: 0, Left: columnExpr(t, c), Right: { Literal: { Value: `'${v}'` } } } } }] });

// Contêiner escuro com título e subtítulo claros (sobrepõe o fundo branco do tema).
function darkVco(text, sub) {
  return {
    title: [{ properties: { show: bool(true), text: str(text), fontSize: num(13), bold: bool(true), fontColor: color(D.text) } }],
    subTitle: [{ properties: sub ? { show: bool(true), text: str(sub), fontSize: num(10), fontColor: color(D.muted) } : { show: bool(false) } }],
    background: [{ properties: { show: bool(true), color: color(D.card), transparency: num(0) } }],
    border: [{ properties: { show: bool(true), color: color(D.border), radius: num(10), width: num(1) } }]
  };
}
const transparentVco = () => ({
  background: [{ properties: { show: bool(false) } }],
  border: [{ properties: { show: bool(false) } }],
  title: [{ properties: { show: bool(false) } }],
  padding: [{ properties: { top: num(0), bottom: num(0), left: num(0), right: num(0) } }]
});
const darkAxes = (valueAxisExtra = {}) => ({
  categoryAxis: [{ properties: { labelColor: color(D.muted), fontSize: num(10), showAxisTitle: bool(false), gridlineShow: bool(false) } }],
  valueAxis: [{ properties: { labelColor: color(D.muted), fontSize: num(10), showAxisTitle: bool(false), gridlineShow: bool(true), gridlineColor: color(D.border), ...valueAxisExtra } }],
  legend: [{ properties: { show: bool(false) } }]
});

function darkSlicer(table, column, label, group) {
  return {
    visualType: "slicer",
    syncGroup: { groupName: group || `Sync_${column}`, fieldChanges: true, filterChanges: true },
    query: { queryState: { Values: { projections: [pc(table, column)] } } },
    objects: {
      data: [{ properties: { mode: str("Dropdown") } }],
      header: [{ properties: { show: bool(true), text: str(label), textSize: num(10), fontColor: color(D.muted) } }],
      items: [{ properties: { textSize: num(10), fontColor: color(D.text), background: color(D.head) } }]
    },
    visualContainerObjects: { ...transparentVco(), padding: [{ properties: { top: num(4), bottom: num(4), left: num(12), right: num(12) } }] }
  };
}

function shapeBg() {
  return {
    visualType: "shape",
    objects: {
      shape: [{ properties: { tileShape: str("rectangleRounded"), roundEdge: int(10) } }],
      fill: [{ properties: { show: bool(true), fillColor: color(D.card), transparency: num(0) }, selector: idDef }],
      outline: [{ properties: { show: bool(true), lineColor: color(D.border), weight: num(1) }, selector: idDef }]
    },
    visualContainerObjects: transparentVco()
  };
}

function kpiCard(measures, valueSize, labelText, labelSize, valueColor) {
  const objects = {
    value: [{ properties: { fontSize: num(valueSize), fontColor: color(valueColor || D.text), labelDisplayUnits: num(1) }, selector: idDef }],
    label: [{ properties: { show: bool(true), fontSize: num(labelSize), fontColor: color(D.muted), ...(labelText ? { text: str(labelText) } : {}) }, selector: idDef }],
    // Sem fillCustom explícito o cartão pinta um fundo branco interno; usa a cor do bloco escuro.
    fillCustom: [{ properties: { show: bool(true), fillColor: color(D.card), transparency: num(0) }, selector: idDef }],
    outline: [{ properties: { show: bool(false) }, selector: idDef }],
    padding: [{ properties: { paddingUniform: num(0) }, selector: idDef }],
    layout: [{ properties: { paddingUniform: num(0) }, selector: idDef }]
  };
  if (measures.length > 1) objects.cardCalloutArea = [{ properties: { show: bool(false) } }];
  return { visualType: "cardVisual", query: { queryState: { Data: { projections: measures.map(pm) } } }, objects, visualContainerObjects: transparentVco() };
}

function sparkline(measure, lineColor) {
  return {
    visualType: "lineChart",
    // Eixo de data contínuo (início da semana) evita a barra de rolagem do eixo categórico.
    query: { queryState: { Category: { projections: [pc("dCalendario", "InicioSemana")] }, Y: { projections: [pm(measure)] } } },
    objects: {
      categoryAxis: [{ properties: { show: bool(false), axisType: str("Scalar") } }],
      valueAxis: [{ properties: { show: bool(false), gridlineShow: bool(false) } }],
      legend: [{ properties: { show: bool(false) } }],
      labels: [{ properties: { show: bool(false) } }],
      dataPoint: [{ properties: { fill: color(lineColor) }, selector: { metadata: ref(measure) } }],
      lineStyles: [{ properties: { strokeWidth: num(2), showMarker: bool(false), areaShow: bool(true) } }]
    },
    visualContainerObjects: transparentVco()
  };
}

function pagina4(pageKey) {
  const v = [];
  v.push(visual(pageKey, "titulo", [M, 16, 1400, 48], 100, textbox("Last Mile · OTIF (On Time In Full) e desvios", 28, D.text, "bold")));
  v.push(visual(pageKey, "subtitulo", [M, 68, 1400, 28], 200, textbox("OT = entregue no prazo · IF = entregue completo e sem avaria · metas: OT por hub, IF 98%, OTIF 94% · dados sintéticos · 01/07 a 20/12/2026", 14, D.muted)));

  // Painel de filtros à esquerda
  const pW = 264, pY = TOP, pH = BOTTOM - TOP;
  v.push(visual(pageKey, "painel-filtros", [M, pY, pW, pH], 300, shapeBg()));
  v.push(visual(pageKey, "painel-titulo", [M + 16, pY + 16, pW - 32, 28], 310, textbox("Filtros", 16, D.text, "bold")));
  const slcs = [
    ["dCalendario", "Mes", "Mês"], ["dCalendario", "Semana", "Semana", "Sync_Semana"], ["dHub", "Regiao", "Região"],
    ["dHub", "Hub", "Hub", "Sync_Hub"], ["dTransportadora", "Transportadora", "Transportadora", "Sync_Transportadora"], ["dCalendario", "Periodo", "Período"]
  ];
  slcs.forEach(([t, c, l, g], i) => v.push(visual(pageKey, `slc-${c}`, [M, pY + 56 + i * 88, pW, 80], 400 + i * 10, darkSlicer(t, c, l, g))));
  v.push(visual(pageKey, "btn-limpar", [M + 16, pY + 56 + 6 * 88 + 16, pW - 32, 40], 500, {
    visualType: "actionButton",
    objects: {
      text: [
        { properties: { show: bool(true) } },
        { properties: { text: str("Limpar filtros"), fontSize: num(11), fontColor: color("#FFFFFF"), horizontalAlignment: str("center") }, selector: idDef }
      ],
      icon: [{ properties: { show: bool(false) } }],
      fill: [{ properties: { show: bool(true) } }, { properties: { fillColor: color(D.btn) }, selector: idDef }],
      outline: [{ properties: { show: bool(false) } }],
      shape: [{ properties: { tileShape: str("rectangleRounded"), roundEdge: int(8) } }]
    },
    visualContainerObjects: {
      background: [{ properties: { show: bool(false) } }],
      border: [{ properties: { show: bool(false) } }],
      title: [{ properties: { show: bool(false) } }],
      visualLink: [{ properties: { show: bool(true), type: str("ClearAllSlicers") } }]
    }
  }));

  // Conteúdo
  const x0 = M + pW + G, cw = W - M - x0, w4 = (cw - 3 * G) / 4;
  const kH = 136;
  const kpis = [
    { key: "ot", main: "OTD %", label: "OT % (no prazo)", delta: "Variação OTD 7d (p.p.)", meta: "Meta OTD %", cor: D.ot },
    { key: "if", main: "IF %", label: "IF % (completo)", delta: "Variação IF 7d (p.p.)", meta: "Meta IF %", cor: D.inf },
    { key: "otif", main: "OTIF %", label: "OTIF % (prazo + completo)", delta: "Variação OTIF 7d (p.p.)", meta: "Meta OTIF %", cor: D.otif },
    { key: "desvios", main: "Desvios", label: "Desvios (OT + IF)", delta: "Variação Desvios 7d %", cor: D.bad }
  ];
  kpis.forEach((k, i) => {
    const x = x0 + i * (w4 + G), z = 1000 + i * 100;
    v.push(visual(pageKey, `kpi-${k.key}-fundo`, [x, TOP, w4, kH], z, shapeBg()));
    v.push(visual(pageKey, `kpi-${k.key}-valor`, [x + 16, TOP + 12, 200, 72], z + 10, kpiCard([k.main], 28, k.label, 11)));
    // Um cartão por número, com rótulo curto: cartão multivalor truncava os nomes das medidas.
    v.push(visual(pageKey, `kpi-${k.key}-delta`, [x + 16, TOP + 84, 100, 44], z + 20, kpiCard([k.delta], 12, "vs 7d ant.", 9)));
    if (k.meta) v.push(visual(pageKey, `kpi-${k.key}-meta`, [x + 124, TOP + 84, 92, 44], z + 25, kpiCard([k.meta], 12, "Meta", 9)));
    v.push(visual(pageKey, `kpi-${k.key}-tendencia`, [x + 224, TOP + 20, w4 - 240, kH - 40], z + 30, sparkline(k.main, k.cor)));
  });

  // Linha 2: composição, desvios OT, desvios IF, ranking de hubs
  const y2 = TOP + kH + G, h2 = 360;
  const comp = [["OTIF (no prazo e completo)", D.ok], ["Falha só OT", D.warn], ["Falha só IF", D.inf], ["Falha OT e IF", D.bad]];
  v.push(visual(pageKey, "rosca-composicao", [x0, y2, w4, h2], 2000, {
    visualType: "donutChart",
    query: { queryState: { Category: { projections: [pc("dComposicaoOTIF", "Composicao")] }, Y: { projections: [pm("Composição OTIF")] } } },
    objects: {
      dataPoint: comp.map(([c, cor]) => ({ properties: { fill: color(cor) }, selector: scope("dComposicaoOTIF", "Composicao", c) })),
      // Legenda à direita: embaixo os 4 nomes longos ficavam truncados.
      legend: [{ properties: { show: bool(true), position: str("RightCenter"), labelColor: color(D.text), fontSize: num(9) } }],
      labels: [{ properties: { show: bool(true), labelStyle: str("Percent of total"), color: color(D.text), fontSize: num(10), percentageLabelPrecision: int(1) } }],
      slices: [{ properties: { innerRadiusRatio: num(62) } }],
      // Valor central automático aparecia truncado ("353 ..."); o total já está no cartão Desvios.
      centerValue: [{ properties: { show: bool(false) } }]
    },
    visualContainerObjects: darkVco("Composição dos pacotes entregues", "Situação OTIF de cada pacote entregue")
  }));
  const barras = [
    { key: "desvios-ot", m: "Desvios OT", pct: "% do Desvio OT", cor: D.ot, t: "Desvios de OT por motivo", s: "Pacotes fora do prazo · % do total de OT na dica" },
    { key: "desvios-if", m: "Desvios IF", pct: "% do Desvio IF", cor: D.inf, t: "Desvios de IF por motivo", s: "Pacotes incompletos ou avariados · % do total de IF na dica" }
  ];
  barras.forEach((b, i) => v.push(visual(pageKey, b.key, [x0 + (i + 1) * (w4 + G), y2, w4, h2], 2100 + i * 100, {
    visualType: "clusteredBarChart",
    query: {
      queryState: { Category: { projections: [pc("dDesvio", "Desvio")] }, Y: { projections: [pm(b.m)] }, Tooltips: { projections: [pm(b.pct)] } },
      sortDefinition: { sort: [{ field: measureExpr(b.m), direction: "Descending" }], isDefaultSort: false }
    },
    objects: {
      ...darkAxes(),
      valueAxis: [{ properties: { show: bool(false), gridlineShow: bool(false) } }],
      dataPoint: [{ properties: { defaultColor: color(b.cor) } }],
      labels: [{ properties: { show: bool(true), fontSize: num(10), color: color(D.text) } }]
    },
    visualContainerObjects: darkVco(b.t, b.s)
  })));
  v.push(visual(pageKey, "ranking-hubs", [x0 + 3 * (w4 + G), y2, w4, h2], 2400, {
    visualType: "clusteredBarChart",
    query: {
      queryState: { Category: { projections: [pc("dHub", "Hub")] }, Y: { projections: [pm("OTIF %")] }, Tooltips: { projections: [pm("Status OTIF"), pm("Gap OTIF (p.p.)")] } },
      sortDefinition: { sort: [{ field: measureExpr("OTIF %"), direction: "Descending" }], isDefaultSort: false }
    },
    objects: {
      ...darkAxes(),
      valueAxis: [{ properties: { show: bool(false), start: num(0.85), end: num(1), gridlineShow: bool(false) } }],
      // Regra por valor: seletor curinga sem metadata (com metadata a cor falha em silêncio).
      dataPoint: [{ properties: { fill: { solid: { color: { expr: measureExpr("Cor Status OTIF") } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }] } }],
      labels: [{ properties: { show: bool(true), fontSize: num(10), color: color(D.text) } }]
    },
    visualContainerObjects: darkVco("Ranking de hubs por OTIF %", "Cor por status (detalhe na dica) · eixo a partir de 85%")
  }));

  // Linha 3: responsabilidade, evolução semanal, matriz por transportadora
  const y3 = y2 + h2 + G, h3 = BOTTOM - y3, wMat = 600, wLinha = cw - w4 - wMat - 2 * G;
  const resp = [["Hub", D.ot], ["Transportadora", D.otif], ["Cliente", D.pink]];
  v.push(visual(pageKey, "rosca-responsabilidade", [x0, y3, w4, h3], 3000, {
    visualType: "donutChart",
    query: { queryState: { Category: { projections: [pc("dDesvio", "Responsabilidade")] }, Y: { projections: [pm("Desvios")] } } },
    objects: {
      dataPoint: resp.map(([c, cor]) => ({ properties: { fill: color(cor) }, selector: scope("dDesvio", "Responsabilidade", c) })),
      legend: [{ properties: { show: bool(true), position: str("Bottom"), labelColor: color(D.text), fontSize: num(10) } }],
      labels: [{ properties: { show: bool(true), labelStyle: str("Percent of total"), color: color(D.text), fontSize: num(10), percentageLabelPrecision: int(1) } }],
      slices: [{ properties: { innerRadiusRatio: num(62) } }],
      // Valor central automático aparecia truncado ("353 ..."); o total já está no cartão Desvios.
      centerValue: [{ properties: { show: bool(false) } }]
    },
    visualContainerObjects: darkVco("Desvios por responsabilidade", "Hub, transportadora ou cliente")
  }));
  v.push(visual(pageKey, "linha-semanal", [x0 + w4 + G, y3, wLinha, h3], 3100, {
    visualType: "lineChart",
    // Eixo de data contínuo (início da semana): com o eixo categórico de 25 semanas aparecia barra de rolagem.
    query: { queryState: { Category: { projections: [pc("dCalendario", "InicioSemana")] }, Y: { projections: ["OTD %", "IF %", "OTIF %", "Meta OTIF %"].map(pm) } } },
    objects: {
      ...darkAxes({ start: num(0.88), end: num(1) }),
      categoryAxis: [{ properties: { axisType: str("Scalar"), labelColor: color(D.muted), fontSize: num(10), showAxisTitle: bool(false), gridlineShow: bool(false) } }],
      legend: [{ properties: { show: bool(true), position: str("Top"), labelColor: color(D.text), fontSize: num(10) } }],
      dataPoint: [
        { properties: { fill: color(D.ot) }, selector: { metadata: ref("OTD %") } },
        { properties: { fill: color(D.inf) }, selector: { metadata: ref("IF %") } },
        { properties: { fill: color(D.otif) }, selector: { metadata: ref("OTIF %") } },
        { properties: { fill: color(D.meta) }, selector: { metadata: ref("Meta OTIF %") } }
      ],
      lineStyles: [
        { properties: { strokeWidth: num(2), showMarker: bool(false) } },
        { properties: { lineStyle: str("dashed"), strokeWidth: num(2) }, selector: { metadata: ref("Meta OTIF %") } }
      ]
    },
    visualContainerObjects: darkVco("OT, IF e OTIF por semana", "Por início da semana · OT = OTD % · tracejado: meta OTIF · eixo a partir de 88%")
  }));
  v.push(visual(pageKey, "matriz-transportadora", [W - M - wMat, y3, wMat, h3], 3200, {
    visualType: "pivotTable",
    query: {
      queryState: { Rows: { projections: [pc("dTransportadora", "Transportadora")] }, Values: { projections: ["OTD %", "IF %", "OTIF %", "Gap OTIF (p.p.)", "Status OTIF"].map(pm) } },
      sortDefinition: { sort: [{ field: measureExpr("OTIF %"), direction: "Descending" }], isDefaultSort: false }
    },
    objects: {
      columnHeaders: [{ properties: { columnAdjustment: str("growToFit"), autoSizeColumnWidth: bool(true), bold: bool(true), fontColor: color(D.muted), backColor: color(D.head), fontSize: num(10) } }],
      rowHeaders: [{ properties: { fontColor: color(D.text), backColor: color(D.card), fontSize: num(11) } }],
      values: [
        { properties: { fontSize: num(11), fontColorPrimary: color(D.text), backColorPrimary: color(D.card), fontColorSecondary: color(D.text), backColorSecondary: color(D.head) } },
        { properties: { fontColor: { solid: { color: { expr: measureExpr("Cor Status OTIF") } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }], metadata: ref("Status OTIF") } }
      ],
      columnTotal: [{ properties: { fontColor: color(D.text), backColor: color(D.head), bold: bool(true) } }],
      rowTotal: [{ properties: { fontColor: color(D.text), backColor: color(D.head), bold: bool(true) } }],
      grid: [{ properties: { gridHorizontalColor: color(D.border), gridVerticalColor: color(D.border), outlineColor: color(D.border) } }]
    },
    visualContainerObjects: { ...darkVco("OTIF por transportadora", "Status em texto e cor"), stylePreset: [{ properties: { name: str("None") } }] }
  }));
  return v;
}

// ---------- páginas ----------
const pagesJsonPath = path.join(DEF, "pages", "pages.json");
const pagesJson = readJson(pagesJsonPath);
const existingPage = readJson(path.join(DEF, "pages", "fc7e641b6a6daa6e3065", "page.json"));
const PAGE_SCHEMA = existingPage.$schema;

const defs = [
  { n: 1, name: "fc7e641b6a6daa6e3065", display: "Visão Geral", build: pagina1 },
  { n: 2, name: hex("pagina-hubs-transportadoras"), display: "Hubs e Transportadoras", build: pagina2 },
  { n: 3, name: hex("pagina-insucessos"), display: "Insucessos", build: pagina3 },
  { n: 4, name: hex("pagina-otif"), display: "OTIF e Desvios", build: pagina4, canvas: D.canvas }
];

for (const d of defs.filter((x) => PAGINAS.includes(x.n))) {
  const dir = path.join(DEF, "pages", d.name);
  fs.rmSync(path.join(dir, "visuals"), { recursive: true, force: true });
  writeJson(path.join(dir, "page.json"), {
    $schema: PAGE_SCHEMA, name: d.name, displayName: d.display, displayOption: "FitToPage", height: H, width: W,
    objects: {
      background: [{ properties: { color: color(d.canvas || C.canvas), transparency: num(0) } }],
      outspace: [{ properties: { color: color(d.canvas || C.canvas), transparency: num(0) } }],
      // Painel de filtros nativo escuro (não herda o tema).
      outspacePane: [{ properties: { backgroundColor: color(C.card), foregroundColor: color(C.ink), border: bool(true), borderColor: color(C.line), checkboxAndApplyColor: color(C.blue), inputBoxColor: color(C.headBg) } }],
      filterCard: [
        { properties: { backgroundColor: color(C.headBg), foregroundColor: color(C.ink), border: bool(true), borderColor: color(C.line), inputBoxColor: color(C.card) }, selector: { id: "Available" } },
        { properties: { backgroundColor: color("#1E3A5F"), foregroundColor: color(C.ink), border: bool(true), borderColor: color(C.blue), inputBoxColor: color(C.card) }, selector: { id: "Applied" } }
      ]
    }
  });
  for (const vis of d.build(d.name)) writeJson(path.join(dir, "visuals", vis.name, "visual.json"), vis.json);
}
const order = defs.filter((d) => fs.existsSync(path.join(DEF, "pages", d.name, "page.json"))).map((d) => d.name);
writeJson(pagesJsonPath, { ...pagesJson, pageOrder: order, activePageName: order[0] });

// ---------- tema ----------
const THEME_BASE = "LastMilePortfolio";
const rr = path.join(REPORT, "StaticResources", "RegisteredResources");
const theme = {
  // Tema escuro: séries vivas para contraste com o fundo #111A2E.
  dataColors: ["#60A5FA", "#22D3EE", "#A78BFA", "#FBBF24", "#94A3B8", "#F472B6", "#4ADE80", "#E2E8F0"],
  foreground: C.ink, foregroundNeutralSecondary: C.slate, foregroundNeutralTertiary: "#64748B",
  background: C.card, backgroundLight: C.headBg, backgroundNeutral: C.line, secondaryBackground: C.headBg, tableAccent: C.blue,
  firstLevelElements: C.ink, secondLevelElements: C.slate, thirdLevelElements: C.line, fourthLevelElements: "#64748B",
  good: "#4ADE80", neutral: "#FBBF24", bad: C.red,
  textClasses: {
    callout: { fontFace: "Segoe UI Semibold", fontSize: 28, color: C.ink },
    title: { fontFace: "Segoe UI Semibold", fontSize: 12, color: C.ink },
    header: { fontFace: "Segoe UI Semibold", fontSize: 12, color: C.ink },
    label: { fontFace: "Segoe UI", fontSize: 10, color: C.slate }
  },
  visualStyles: {
    "*": { "*": {
      background: [{ show: true, color: { solid: { color: C.card } }, transparency: 0 }],
      border: [{ show: true, color: { solid: { color: C.line } }, radius: 10, width: 1 }],
      dropShadow: [{ show: false }],
      categoryAxis: [{ labelColor: { solid: { color: C.slate } }, titleColor: { solid: { color: C.slate } }, gridlineColor: { solid: { color: C.line } } }],
      valueAxis: [{ labelColor: { solid: { color: C.slate } }, titleColor: { solid: { color: C.slate } }, gridlineColor: { solid: { color: C.line } } }],
      legend: [{ labelColor: { solid: { color: C.ink } } }]
    } },
    tableEx: { "*": { columnHeaders: [{ autoSizeColumnWidth: true, columnAdjustment: "growToFit" }] } },
    pivotTable: { "*": { columnHeaders: [{ autoSizeColumnWidth: true, columnAdjustment: "growToFit" }] } }
  }
};
const themeJson = JSON.stringify(theme);
const themeName = `${THEME_BASE}-${hex(themeJson, 8)}.json`;
fs.mkdirSync(rr, { recursive: true });
for (const f of fs.readdirSync(rr)) if (f.startsWith(THEME_BASE + "-") && f !== themeName) fs.unlinkSync(path.join(rr, f));
writeJson(path.join(rr, themeName), { name: themeName, ...theme });

const reportPath = path.join(DEF, "report.json");
const report = readJson(reportPath);
report.themeCollection.customTheme = { name: themeName, reportVersionAtImport: report.themeCollection.baseTheme.reportVersionAtImport, type: "RegisteredResources" };
report.resourcePackages = (report.resourcePackages || []).filter((p) => p.name !== "RegisteredResources");
report.resourcePackages.push({ name: "RegisteredResources", type: "RegisteredResources", items: [{ name: themeName, path: themeName, type: "CustomTheme" }] });
writeJson(reportPath, report);

console.log(JSON.stringify({ paginas: order, tema: themeName }));
