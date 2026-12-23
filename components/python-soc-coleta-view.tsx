"use client";

// Caso 2 do Projeto Python: ETL Sheets -> Sheets (coleta da aba daily para a Base semanal).
// Todos os identificadores (planilhas, SOCs, credenciais) foram anonimizados; dados da prévia são sintéticos.
import type { CSSProperties } from "react";
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, PyTerminal, pyStyles } from "@/components/python-case-ui";

const ACCENT = "#0891b2";
const WEEKLY_REPORT_URL = "https://docs.google.com/spreadsheets/d/1G6fEOgnpFFd1ZpFBfuFeshOUNRG6jMZQPisBovmDKKc/edit?gid=0#gid=0";

const etapas: CaseStep[] = [
  {
    title: "Conectar",
    detail: "OAuth com escopo só de planilhas. A credencial vem de variável de ambiente ou arquivo local, nunca do código.",
    tools: ["OAuth", "gspread"]
  },
  {
    title: "Ler o cabeçalho",
    detail: "Identifica em cada coluna se o dado é realizado ou projetado, a semana, a data e se a semana já fechou.",
    tools: ["Leitura de cabeçalho"]
  },
  {
    title: "Mapear as linhas",
    detail: "Localiza cada indicador pela chave (tipo, métrica, SOC), não pela posição. Inserir linhas na origem não quebra a leitura.",
    tools: ["Índice por chave"]
  },
  {
    title: "Ler em lote",
    detail: "Busca todas as faixas necessárias em chamadas de até 100 faixas, com valores brutos, sem formatação regional.",
    tools: ["batch_get", "UNFORMATTED_VALUE"]
  },
  {
    title: "Montar a tabela",
    detail: "Junta fechamentos de semanas encerradas e dias realizados dos últimos 30 dias, até ontem no fuso de São Paulo.",
    tools: ["Janela móvel", "America/Sao_Paulo"]
  },
  {
    title: "Gravar com backup",
    detail: "Salva a Base atual em CSV, reescreve tudo em uma chamada e aplica os formatos numéricos por coluna.",
    tools: ["Backup CSV", "Gravação em lote"]
  }
];

const decisoes = [
  {
    title: "Leitura por chave, não por posição",
    text: "A daily tem centenas de linhas e muda com frequência. O script indexa (Type, Metric, Code) e guarda a primeira ocorrência, então a posição física da linha deixa de importar."
  },
  {
    title: "Janela móvel e semanas fechadas",
    text: "Só entram dias com status Actual anteriores a hoje (fuso America/Sao_Paulo). Fechamentos semanais só entram se a semana estiver marcada como fechada e tiver dias dentro da janela."
  },
  {
    title: "Erro de célula vira vazio, não zero",
    text: "Valores como #N/A, #DIV/0! ou \"-\" viram célula vazia. Gravar 0 distorceria médias e metas no relatório que consome a Base. O log conta quantas células ficaram vazias."
  },
  {
    title: "Leituras em lote",
    text: "As faixas são agrupadas em batch_get de até 100 por chamada, com UNFORMATTED_VALUE para receber números e datas seriais sem formatação regional."
  },
  {
    title: "Backup antes de reescrever",
    text: "A Base é exportada para CSV (separador ;, UTF-8 com BOM) antes de cada gravação. Os 30 backups mais recentes são mantidos e os anteriores são apagados."
  },
  {
    title: "Modo simulação",
    text: "Com --simular o script monta tudo e só registra exemplos no log, sem gravar. Permite validar mudanças de origem sem risco para o relatório."
  }
];

type Linha = { data: string; semana: string; soc: string; ado: string; packed: string; packing: string; abs: string; dw: string; r2p: string };

// Prévia 100% sintética do que a Base recebe.
const previa: Linha[] = [
  { data: "Semanal", semana: "W50", soc: "SOC-A", ado: "182.430", packed: "1.214", packing: "1.088", abs: "6,2%", dw: "18,4%", r2p: "9,8" },
  { data: "Semanal", semana: "W50", soc: "SOC-B", ado: "96.715", packed: "1.047", packing: "962", abs: "4,9%", dw: "22,1%", r2p: "11,3" },
  { data: "Semanal", semana: "W50", soc: "SOC-C", ado: "141.902", packed: "1.163", packing: "1.021", abs: "7,4%", dw: "15,7%", r2p: "10,6" },
  { data: "14/12/2026", semana: "W51", soc: "SOC-A", ado: "27.316", packed: "1.236", packing: "1.102", abs: "5,8%", dw: "17,9%", r2p: "9,4" },
  { data: "14/12/2026", semana: "W51", soc: "SOC-B", ado: "13.884", packed: "1.019", packing: "940", abs: "", dw: "23,0%", r2p: "12,1" },
  { data: "14/12/2026", semana: "W51", soc: "SOC-C", ado: "20.557", packed: "1.178", packing: "1.034", abs: "8,1%", dw: "16,2%", r2p: "10,2" }
];

const colunas: { key: keyof Linha; label: string; num?: boolean }[] = [
  { key: "data", label: "DATA" },
  { key: "semana", label: "Semana" },
  { key: "soc", label: "SOC" },
  { key: "ado", label: "ADO processado", num: true },
  { key: "packed", label: "Packed Productivity", num: true },
  { key: "packing", label: "Packing Productivity", num: true },
  { key: "abs", label: "ABS", num: true },
  { key: "dw", label: "%DW", num: true },
  { key: "r2p", label: "Lead time R2P [h]", num: true }
];

const codigoConfig = String.raw`"""Coleta SOC: aba daily (controle diário) -> aba Base (relatório semanal).

Uso:
    python coleta.py              # grava na Base (faz backup CSV antes)
    python coleta.py --simular    # só mostra o que seria gravado
Requer: pip install gspread google-auth tzdata
"""
import json
import os
from pathlib import Path

PASTA = Path(os.environ.get("COLETA_PASTA", Path.cwd())).expanduser()
ARQUIVO_CREDENCIAIS = PASTA / "credenciais.json"   # token OAuth — fora do git

# Identificadores vêm do ambiente; nenhum ID real fica no código.
ORIGEM_ID = os.environ["COLETA_ORIGEM_ID"]
ORIGEM_ABA = "daily"
DESTINO_ID = os.environ["COLETA_DESTINO_ID"]
DESTINO_ABA = "Base"
ABA_PARAMETROS = "Parâmetros"
PARAM_SOCS = "H5:H40"            # lista de SOCs do relatório

FUSO = "America/Sao_Paulo"
STATUS_REALIZADO = "Actual"
JANELA_DIAS = 30
MANTER_BACKUPS = 30
ROTULO_SEMANAL = "Semanal"

# Blocos da daily: apelido -> (Type, Metric) exatamente como na planilha
BLOCOS = {
    "received_total": ("Received", "Received Total"),
    "prod_packed":    ("Summary", "Prod. [p_ed/t_work]"),
    "prod_packing":   ("Summary", "Packing Prod. [p_ing/t_work]"),
    "abs":            ("HC (Actual & Proj.)", "Abs [% of apt]"),
    "dw_pct":         ("Summary", "DW % [of total working]"),
    "leadtime":       ("Summary", "Leadtime R2P [h]"),
}

# Colunas da Base: cabeçalho -> (bloco, formato numérico)
COLUNAS = {
    "ADO processado":       ("received_total", ("NUMBER", "#,##0")),
    "Packed Productivity":  ("prod_packed",    ("NUMBER", "#,##0")),
    "Packing Productivity": ("prod_packing",   ("NUMBER", "#,##0")),
    "ABS":                  ("abs",            ("PERCENT", "0.0%")),
    "%DW":                  ("dw_pct",         ("PERCENT", "0.0%")),
    "Lead time R2P":        ("leadtime",       ("NUMBER", "0.0")),
}
CABECALHO = ["DATA", "Semana", "SOC", *COLUNAS]


def _carregar_credenciais() -> dict:
    """Ambiente (JSON) > arquivo local. Credencial nunca fica no código-fonte."""
    if os.environ.get("COLETA_CREDENCIAIS"):
        return json.loads(os.environ["COLETA_CREDENCIAIS"])
    if ARQUIVO_CREDENCIAIS.is_file():
        return json.loads(ARQUIVO_CREDENCIAIS.read_text(encoding="utf-8"))
    raise FileNotFoundError(f"Credenciais não encontradas em {ARQUIVO_CREDENCIAIS}")
`;

const codigoLeitura = String.raw`EPOCA_SHEETS = date(1899, 12, 30)
RE_SEMANA = re.compile(r"W(\d+)Y(\d+)")
RE_INTERVALO = re.compile(r"\d+/\w+-\d+/\w+")   # "30/Nov-6/Dec"


def numero(v):
    """Célula -> float; vazio, texto ("-") ou erro (#N/A, #DIV/0!) -> None."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    return float(v)


class Daily:
    def __init__(self, planilha):
        self.ws = planilha.worksheet(ORIGEM_ABA)
        self.ultima = col_letra(self.ws.col_count)
        rotulos, cab = self.ws.batch_get(
            [f"H1:L{self.ws.row_count}", f"N1:{self.ultima}6"],
            value_render_option="UNFORMATTED_VALUE",
        )
        cab = [list(cab[k]) if k < len(cab) else [] for k in range(6)]

        self.dias, self.semanas, vistos = [], [], set()
        for i in range(max(len(x) for x in cab)):
            status, fechada = celula(cab[0], i), celula(cab[1], i)
            sem, dt = str(celula(cab[3], i)).strip(), celula(cab[4], i)
            if not RE_SEMANA.fullmatch(sem):
                continue                      # ignora meses, WTD/MTD/YTD
            if isinstance(dt, (int, float)) and not isinstance(dt, bool):
                d = EPOCA_SHEETS + timedelta(days=int(dt))
                if str(status).strip() == STATUS_REALIZADO and d not in vistos:
                    vistos.add(d)
                    self.dias.append((i, d, rotulo_semana(sem)))
            elif isinstance(dt, str) and RE_INTERVALO.fullmatch(dt.strip()) \
                    and str(fechada).strip() == "1":
                self.semanas.append((i, rotulo_semana(sem)))

        # (type, metric, code) -> nº da linha (primeira ocorrência)
        self.linha = {}
        for num, r in enumerate(rotulos, start=1):
            r = [str(x).strip() for x in (list(r) + [""] * 5)[:5]]
            if r[4].startswith("SOC-"):
                self.linha.setdefault((r[0], r[1], r[4]), num)

    def ler(self, blocos, socs):
        faixas, chaves = [], []
        for b in blocos:
            tipo, metrica = BLOCOS[b]
            for s in socs:
                num = self.linha.get((tipo, metrica, f"SOC-{s}"))
                if num is None:
                    log.warning("Sem linha na daily para %s / SOC-%s", BLOCOS[b], s)
                    continue
                faixas.append(f"N{num}:{self.ultima}{num}")
                chaves.append((b, s))
        out = {}
        for k in range(0, len(faixas), 100):          # lotes de até 100 faixas
            lote = self.ws.batch_get(faixas[k:k + 100], value_render_option="UNFORMATTED_VALUE")
            for chave, vr in zip(chaves[k:k + 100], lote):
                out[chave] = vr[0] if vr else []
        return out
`;

const codigoGravacao = String.raw`def montar(daily, socs, hoje):
    inicio = hoje - timedelta(days=JANELA_DIAS)
    dias = [x for x in daily.dias if inicio <= x[1] < hoje]       # até ontem
    semanas_janela = {sem for _, _, sem in dias}
    semanas = [x for x in daily.semanas if x[1] in semanas_janela]
    valores = daily.ler(sorted({b for b, _ in COLUNAS.values()}), socs)

    def linha(data_cel, semana, soc, idx):
        reg = [data_cel, semana, soc]
        for b, _ in COLUNAS.values():
            v = numero(celula(valores.get((b, soc), []), idx))
            reg.append("" if v is None else v)                     # vazio, nunca 0
        return reg

    registros = [linha(ROTULO_SEMANAL, sem, s, idx) for idx, sem in semanas for s in socs]
    registros += [linha(serial(d), sem, s, idx) for idx, d, sem in dias for s in socs]
    return registros


def backup(ws):
    PASTA_BACKUP.mkdir(exist_ok=True)
    arq = PASTA_BACKUP / f"base_{datetime.now(ZoneInfo(FUSO)):%Y%m%d_%H%M%S}.csv"
    with open(arq, "w", newline="", encoding="utf-8-sig") as f:
        csv.writer(f, delimiter=";").writerows(ws.get_all_values())
    for antigo in sorted(PASTA_BACKUP.glob("base_*.csv"))[:-MANTER_BACKUPS]:
        antigo.unlink()                                             # rotação


def gravar(ws, registros):
    backup(ws)
    linhas = [CABECALHO] + registros
    n_lin, n_col = max(len(linhas) + 50, 1000), len(CABECALHO)
    ws.clear()
    ws.resize(rows=n_lin, cols=n_col)
    ws.update(range_name=f"A1:{rowcol_to_a1(len(linhas), n_col)}",
              values=linhas, value_input_option="RAW")
    formatos = [{"range": f"A2:A{n_lin}",
                 "format": {"numberFormat": {"type": "DATE", "pattern": "dd/mm/yyyy"}}}]
    for j, (_, (tipo, padrao)) in enumerate(COLUNAS.values(), start=4):
        c = col_letra(j)
        formatos.append({"range": f"{c}2:{c}{n_lin}",
                         "format": {"numberFormat": {"type": tipo, "pattern": padrao}}})
    ws.batch_format(formatos)
`;

const logSimulado = [
  "2026-12-15 06:00:02 INFO Conectado (escopo: spreadsheets)",
  "2026-12-15 06:00:04 INFO SOCs em Parâmetros!H5:H40: 3",
  "2026-12-15 06:00:07 INFO Semanas: W46,W47,W48,W49,W50 (5) | dias: 2026-11-15 a 2026-12-14 (30) | SOCs: 3 | linhas: 105 | células vazias: 4",
  "2026-12-15 06:00:08 INFO Backup da Base atual: backups/base_20261215_060008.csv",
  "2026-12-15 06:00:11 INFO Base reescrita: 105 linhas de dados"
];

// Weekly Report: réplica do relatório que consome a Base (W-2 x W-1 por SOC).
// Valores 100% sintéticos; a coluna W50 repete a prévia acima. Limiares de "desvio relevante" são ilustrativos.
type Sentido = "maior" | "menor" | "neutro";
type TipoMetrica = "volume" | "inteiro" | "pct" | "horas";
type MetricaReport = { label: string; tipo: TipoMetrica; sentido: Sentido; limiar: number };

const metricasReport: MetricaReport[] = [
  { label: "ADO processado", tipo: "volume", sentido: "neutro", limiar: 10 },
  { label: "Packed Productivity", tipo: "inteiro", sentido: "maior", limiar: 5 },
  { label: "Packing Productivity", tipo: "inteiro", sentido: "maior", limiar: 5 },
  { label: "ABS", tipo: "pct", sentido: "menor", limiar: 1 },
  { label: "%DW", tipo: "pct", sentido: "menor", limiar: 1 },
  { label: "Lead time R2P", tipo: "horas", sentido: "menor", limiar: 1 }
];

// Ordem dos valores = ordem de metricasReport. null = célula vazia na Base.
const socsReport: { soc: string; w50: (number | null)[]; w51: (number | null)[] }[] = [
  { soc: "SOC-A", w50: [182430, 1214, 1088, 6.2, 18.4, 9.8], w51: [175910, 1263, 1149, 7.3, 17.6, 8.6] },
  { soc: "SOC-B", w50: [96715, 1047, 962, 4.9, 22.1, 11.3], w51: [84320, 981, 925, 5.3, 24.6, 12.0] },
  { soc: "SOC-C", w50: [141902, 1163, 1021, 7.4, 15.7, 10.6], w51: [148215, 1171, 1046, 6.1, 15.9, null] }
];

const fmt1 = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function formatarValor(v: number | null, tipo: TipoMetrica): string {
  if (v === null) return "sem dado";
  if (tipo === "volume") return `${Math.round(v / 1000).toLocaleString("pt-BR")}k`;
  if (tipo === "inteiro") return Math.round(v).toLocaleString("pt-BR");
  if (tipo === "pct") return `${fmt1(v)}%`;
  return `${fmt1(v)} h`;
}

type Delta = { texto: string; leitura: string; cor: string; fundo: string };

function calcularDelta(antes: number | null, depois: number | null, m: MetricaReport): Delta | null {
  if (antes === null || depois === null || antes === 0) return null;
  // Volume e produtividade: variação relativa (%). Percentuais: diferença em p.p. Horas: diferença absoluta.
  const relativo = m.tipo === "volume" || m.tipo === "inteiro";
  const diff = relativo ? ((depois - antes) / antes) * 100 : depois - antes;
  const unidade = relativo ? "%" : m.tipo === "pct" ? " p.p." : " h";
  const subiu = diff > 0;
  const relevante = Math.abs(diff) >= m.limiar;
  const melhora = m.sentido === "neutro" ? null : (m.sentido === "maior") === subiu;
  const cor = melhora === null ? "#475569" : melhora ? "#166534" : "#b91c1c";
  const fundo = !relevante ? "transparent" : melhora === null ? "#dbeafe" : melhora ? "#dcfce7" : "#fee2e2";
  const leitura = `${subiu ? "alta" : "queda"}${melhora === null ? "" : melhora ? ", melhora" : ", piora"}${relevante ? ", desvio relevante" : ""}`;
  return { texto: `${subiu ? "▲" : "▼"} ${fmt1(Math.abs(diff))}${unidade}`, leitura, cor, fundo };
}

const srOnly: CSSProperties = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap"
};

function WeeklyReportPreview() {
  // Neutraliza as regras globais de table/th/td (min-width 960px, caixa alta, fundo) só nesta réplica.
  const th: CSSProperties = {
    padding: "6px 8px",
    fontSize: "10.5px",
    color: "#64748b",
    fontWeight: 600,
    textAlign: "right",
    whiteSpace: "nowrap",
    textTransform: "none",
    background: "transparent",
    borderBottom: "none"
  };
  const td: CSSProperties = { padding: "6px 8px", fontSize: "12.5px", textAlign: "right", borderBottom: "none", fontVariantNumeric: "tabular-nums" };
  return (
    <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "clamp(12px, 3vw, 20px) clamp(10px, 3vw, 20px) 8px", background: "#ffffff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <p style={{ margin: 0, fontSize: "22px", fontWeight: 800, color: "#1e3a8a" }}>Weekly Report · SOCs</p>
          <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#334155", fontWeight: 600 }}>
            W-2 · W50 (07/12 a 13/12) <span aria-hidden="true">→</span>
            <span style={srOnly}>comparado com</span> W-1 · W51 (14/12 a 20/12)
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ display: "inline-block", border: "1px solid #1e3a8a", borderRadius: "4px", padding: "4px 14px", fontWeight: 800, color: "#1e3a8a" }}>
            Semana W-1: W51
          </span>
          <p style={{ margin: "6px 0 0", fontSize: "11px", color: "#64748b" }}>
            verde melhora · vermelho piora · azul variação de volume · fundo colorido = desvio relevante
          </p>
        </div>
      </div>
      <div aria-hidden="true" style={{ height: "4px", background: "#ef4433", borderRadius: "2px", margin: "12px 0 18px" }} />

      {/* min(…, 100%) evita que o card de 300px estoure a largura no celular. */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: "16px" }}>
        {socsReport.map((s) => (
          // Em telas estreitas a tabela rola na horizontal dentro do card, sem alargar a página.
          <div key={s.soc} style={{ overflowX: "auto", minWidth: 0, position: "relative" }}>
            <table style={{ width: "100%", minWidth: 0, borderCollapse: "collapse", fontSize: "12.5px", marginBottom: "12px" }}>
              <caption style={{ textAlign: "left", fontSize: "17px", fontWeight: 800, color: "#1e3a8a", paddingBottom: "4px" }}>{s.soc}</caption>
              <thead>
                <tr style={{ borderBottom: "2px solid #1e3a8a" }}>
                  <th scope="col" style={{ ...th, textAlign: "left" }}>
                    Indicador
                  </th>
                  <th scope="col" style={th}>
                    W-2 · W50
                  </th>
                  <th scope="col" style={{ ...th, color: "#0f172a" }}>
                    W-1 · W51
                  </th>
                  <th scope="col" style={th}>
                    Δ
                  </th>
                </tr>
              </thead>
              <tbody>
                {metricasReport.map((m, i) => {
                  const delta = calcularDelta(s.w50[i], s.w51[i], m);
                  const vazio = { color: "#94a3b8" };
                  return (
                    <tr key={m.label} style={{ borderBottom: "1px solid #e2e8f0" }}>
                      <th scope="row" style={{ ...th, fontSize: "12.5px", textAlign: "left", fontWeight: 400, color: "#1e3a8a" }}>
                        {m.label}
                      </th>
                      <td style={{ ...td, color: "#64748b", ...(s.w50[i] === null ? vazio : {}) }}>{formatarValor(s.w50[i], m.tipo)}</td>
                      <td style={{ ...td, fontWeight: 700, color: "#0f172a", ...(s.w51[i] === null ? vazio : {}) }}>
                        {formatarValor(s.w51[i], m.tipo)}
                      </td>
                      <td
                        style={{
                          ...td,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          color: delta ? delta.cor : "#94a3b8",
                          background: delta ? delta.fundo : "transparent"
                        }}
                      >
                        {delta ? (
                          <>
                            <span aria-hidden="true">{delta.texto}</span>
                            <span style={srOnly}>{`${delta.texto.slice(2)} (${delta.leitura})`}</span>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PythonSocColetaView({ onBackToCapa }: { onBackToCapa?: () => void } = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Script Python que coleta os indicadores da planilha diária dos SOCs e reescreve a Base do relatório semanal: dias realizados dos
            últimos 30 dias e semanas fechadas, em uma tabela única pronta para fórmulas e gráficos.
          </>
        }
        highlights={[
          { label: "Janela de dados", value: "30 dias", note: "Status Actual, até ontem" },
          { label: "Métricas por SOC", value: "6 indicadores", note: "ADO, produtividade, ABS, %DW, R2P" },
          { label: "Leitura", value: "Lotes de 100 faixas", note: "batch_get com valores brutos" },
          { label: "Segurança da Base", value: "Backup a cada execução", note: "30 versões CSV mantidas" }
        ]}
        kicker="Caso 2 · Python · ETL no Google Sheets"
        title="Pipeline SOC: da planilha diária ao relatório semanal"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="soc-resumo">
        <h2 id="soc-resumo" style={pyStyles.h2}>
          1. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Copiar os indicadores da planilha diária para o relatório semanal era manual, lento e sujeito a pegar dia projetado ou semana aberta."
            },
            {
              label: "Solução",
              text: "Um script Python que coleta só dias realizados e semanas fechadas e reescreve a Base do relatório em uma tabela única."
            },
            {
              label: "Resultado",
              text: "Base atualizada a cada execução, com backup automático, alimentando o Weekly Report por SOC (W-2 × W-1)."
            },
            { label: "Ferramentas", text: "Python, gspread (Google Sheets API), leitura em lote, backup CSV e fuso America/Sao_Paulo." }
          ]}
        />
        <p style={{ ...pyStyles.boxText, marginTop: "14px" }}>
          A lista de SOCs vem da aba Parâmetros do próprio relatório: incluir um SOC não exige mudar código.
        </p>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="soc-passos">
        <h2 id="soc-passos" style={pyStyles.h2}>
          2. Passo a passo de uma execução
        </h2>
        <p style={pyStyles.lead}>Cada execução reconstrói a Base do zero: rodar duas vezes no mesmo dia gera o mesmo resultado.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Automatizei a cópia da planilha diária para o relatório semanal: o script coleta só dados realizados, lê tudo em lote e
          reescreve a Base com backup, alimentando o Weekly Report por SOC.&quot;
        </PitchBox>
      </section>

      <section className="card" style={pyStyles.card}>
        <h2 style={pyStyles.h2}>3. Prévia da Base gerada</h2>
        <p style={pyStyles.lead}>
          Dados sintéticos. Linhas com DATA = &quot;Semanal&quot; são fechamentos de semana; as demais são dias. Célula sem valor aparece como
          &quot;sem dado&quot;.
        </p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", minWidth: "820px" }}>
            <caption style={{ textAlign: "left", padding: "10px 12px", fontSize: "12px", color: "#64748b", background: "#f8fafc" }}>
              Aba Base · 6 de 105 linhas
            </caption>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                {colunas.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    style={{
                      padding: "8px 12px",
                      textAlign: c.num ? "right" : "left",
                      color: "#334155",
                      fontWeight: 700,
                      fontSize: "12px",
                      whiteSpace: "nowrap",
                      textTransform: "none",
                      background: "transparent"
                    }}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previa.map((l, i) => (
                <tr key={`${l.data}-${l.soc}`} style={{ borderTop: "1px solid #e2e8f0", background: i < 3 ? "#ecfeff" : "#ffffff" }}>
                  {colunas.map((c) => (
                    <td
                      key={c.key}
                      style={{
                        padding: "8px 12px",
                        textAlign: c.num ? "right" : "left",
                        fontVariantNumeric: "tabular-nums",
                        color: l[c.key] ? "#0f172a" : "#94a3b8",
                        fontWeight: c.key === "data" && l.data === "Semanal" ? 700 : 400
                      }}
                    >
                      {l[c.key] || "sem dado"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: "18px" }}>
          <PyTerminal lines={logSimulado} title="coleta.log" />
        </div>
      </section>

      <section className="card" style={pyStyles.card}>
        <h2 style={pyStyles.h2}>4. Resultado: Weekly Report por SOC</h2>
        <p style={pyStyles.lead}>
          Relatório semanal no Google Sheets construído sobre a Base: compara W-2 com W-1 por SOC e destaca os desvios. Réplica com dados
          sintéticos e os 6 indicadores da Base. Desvio relevante (ilustrativo): ADO ≥ 10%, produtividade ≥ 5%, ABS e %DW ≥ 1 p.p., lead
          time ≥ 1 h. Sem dado na Base, o Δ fica &quot;–&quot;.
        </p>
        <p style={{ margin: "0 0 14px" }}>
          <a
            href={WEEKLY_REPORT_URL}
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
            Abrir planilha do Weekly Report ↗
          </a>
        </p>
        <WeeklyReportPreview />
      </section>

      <section className="card" style={pyStyles.card}>
        <h2 style={pyStyles.h2}>5. Decisões técnicas</h2>
        <div style={pyStyles.grid(280)}>
          {decisoes.map((d) => (
            <div key={d.title} style={pyStyles.box}>
              <h3 style={pyStyles.boxTitle}>{d.title}</h3>
              <p style={pyStyles.boxText}>{d.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={pyStyles.card}>
        <h2 style={pyStyles.h2}>6. Código (trechos anonimizados)</h2>
        <p style={pyStyles.lead}>
          IDs de planilha, nomes de unidade e credenciais foram removidos. Na versão publicada a credencial só é lida do ambiente ou de
          arquivo local fora do controle de versão.
        </p>
        <PyCodeTabs
          files={[
            { id: "config", label: "config.py", code: codigoConfig },
            { id: "leitura", label: "leitura_daily.py", code: codigoLeitura },
            { id: "gravacao", label: "montagem_gravacao.py", code: codigoGravacao }
          ]}
        />
      </section>
    </div>
  );
}
