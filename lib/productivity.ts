// AI maintenance map: server mapping and calculations for Live Prod HC and
// Live Prod Esteiras. Both pages read the raw sheet from the productivity ID.
import { LIVE_CACHE_TTL_MS, getNewPageSpreadsheetId, readSheetRows } from "./data-source";
import { withComputedCache } from "./computed-cache";
import { MOCK_HOUR_LOAD, createMockRandom } from "./mock-random";
import type { ProductivityBelt, ProductivityDashboard, ProductivityHour, ProductivityRawRow } from "./types";

const PRODUCTIVITY_RAW_RANGE = "A:Q";

function text(value: unknown) {
  return String(value ?? "").trim();
}

function pick(row: Record<string, string>, ...columns: string[]) {
  for (const column of columns) {
    const value = text(row[column]);
    if (value) return value;
  }

  const entries = Object.entries(row);
  for (const column of columns) {
    const target = normalizeColumnName(column);
    const match = entries.find(([key]) => normalizeColumnName(key) === target);
    const value = match ? text(match[1]) : "";
    if (value) return value;
  }

  return "";
}

function normalizeColumnName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function numberValue(value: unknown) {
  const raw = text(value);
  const normalized = raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(raw)
      ? raw.replace(/\./g, "")
      : raw;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function uniq(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function efficiency(real: number, meta: number) {
  return meta > 0 ? Math.round((real / meta) * 1000) / 10 : 0;
}

const OPERATION_HOURS = Array.from({ length: 24 }, (_, index) => (index + 6) % 24);

function hourNumber(value: string) {
  const parsed = Number(text(value).replace("h", ""));
  return Number.isFinite(parsed) ? parsed : -1;
}

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}h`;
}

function saoPauloNowParts() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false
  }).formatToParts(new Date());

  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return {
    dateKey: `${part("year")}-${part("month")}-${part("day")}`,
    hour: Number(part("hour"))
  };
}

function saoPauloTodayKey() {
  return saoPauloNowParts().dateKey;
}

function normalizeDateKey(value: string) {
  const textValue = text(value);
  const iso = textValue.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const br = textValue.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;

  return textValue;
}

function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function operationalDateKey(row: ProductivityRawRow) {
  const dateKey = normalizeDateKey(row.cutoffData);
  return hourNumber(row.hora) < 6 ? addDays(dateKey, -1) : dateKey;
}

function operationalHourIndex(hour: number) {
  return OPERATION_HOURS.indexOf(hour);
}

function currentOperationalDateAndIndex() {
  const now = saoPauloNowParts();
  const currentHour = Number.isFinite(now.hour) ? now.hour : 0;
  return {
    dateKey: currentHour < 6 ? addDays(now.dateKey, -1) : now.dateKey,
    hourIndex: operationalHourIndex(currentHour)
  };
}

function isMetaAteMomento(row: ProductivityRawRow) {
  const now = currentOperationalDateAndIndex();
  const rowDate = operationalDateKey(row);
  const rowIndex = operationalHourIndex(hourNumber(row.hora));

  if (rowDate < now.dateKey) return true;
  if (rowDate > now.dateKey) return false;
  return rowIndex >= 0 && rowIndex <= now.hourIndex;
}

function topEntries(map: Map<string, number>, limit = 5) {
  return Array.from(map.entries())
    .map(([nome, qtd]) => ({ nome, qtd }))
    .sort((a, b) => b.qtd - a.qtd)
    .slice(0, limit);
}

function mapRawRow(row: Record<string, string>): ProductivityRawRow {
  const cutoffData = pick(row, "cutoff_data", "cutoff data", "Cutoff Data", "DATA", "Data", "data", "Data Operacional");
  return {
    opsId: pick(row, "Opsid", "opsid", "Ops ID"),
    nome: pick(row, "Nome", "nome", "Operador", "operador"),
    estacao: pick(row, "Esta\u00e7\u00e3o", "Estacao", "estacao", "station", "Station", "Estacao Atual"),
    atividade: pick(row, "Ativ", "Atividade", "atividade"),
    horasTrabalhadas: numberValue(pick(row, "Horas", "horas")),
    hin: pick(row, "Hin", "hin", "HIN"),
    hout: pick(row, "Hout", "hout", "HOUT"),
    cutoffData: cutoffData || saoPauloTodayKey(),
    hora: pick(row, "Hora", "hora", "HORA", "Hour", "hour"),
    esteira: pick(row, "nome_esteira", "esteira", "nome esteira", "Esteira", "ESTEIRA", "Linha", "line"),
    shipments: numberValue(
      pick(
        row,
        "contagem_shipment_id",
        "contagem shipment id",
        "contagem_shipment",
        "shipments",
        "shipment_id",
        "Pacotes",
        "pacotes",
        "Packed",
        "packed",
        "Packing",
        "packing",
        "PACKING",
        "Volume",
        "volume",
        "Produzido",
        "produzido",
        "Real",
        "REAL",
        "Quantidade",
        "QTD"
      )
    ),
    turno: pick(row, "TURNO", "turno"),
    metaHora: numberValue(
      pick(
        row,
        "META HORA",
        "meta hora",
        "Meta Hora",
        "META AJUSTADA",
        "meta ajustada",
        "Meta da Esteira",
        "meta da esteira",
        "META ESTEIRA",
        "meta_esteira",
        "Meta",
        "META"
      )
    ),
    key: pick(row, "KEY", "key")
  };
}

function buildHourRows(rows: ProductivityRawRow[]): ProductivityHour[] {
  const byHour = new Map<number, { real: number; metaKeys: Map<string, number> }>();

  rows.forEach((row) => {
    const hour = hourNumber(row.hora);
    if (hour < 0) return;
    const current = byHour.get(hour) ?? { real: 0, metaKeys: new Map<string, number>() };
    current.real += row.shipments;
    const metaKey = `${row.key || row.esteira}-${operationalDateKey(row)}-${hour}`;
    current.metaKeys.set(metaKey, Math.max(current.metaKeys.get(metaKey) ?? 0, row.metaHora));
    byHour.set(hour, current);
  });

  return OPERATION_HOURS.map((hour) => {
      const item = byHour.get(hour) ?? { real: 0, metaKeys: new Map<string, number>() };
      const meta = Array.from(item.metaKeys.values()).reduce((sum, value) => sum + value, 0);
      return {
        hora: hourLabel(hour),
        real: item.real,
        meta,
        gap: item.real - meta,
        eficiencia: efficiency(item.real, meta)
      };
    });
}

function buildBeltRows(rows: ProductivityRawRow[]): ProductivityBelt[] {
  const byBelt = new Map<
    string,
    {
      rows: ProductivityRawRow[];
      metaAtualKeys: Map<string, number>;
      metaTurnoKeys: Map<string, number>;
      atividadeMap: Map<string, number>;
      operadorMap: Map<string, number>;
      estacaoMap: Map<string, number>;
    }
  >();

  rows.forEach((row) => {
    const current =
      byBelt.get(row.esteira) ??
      {
        rows: [],
        metaAtualKeys: new Map<string, number>(),
        metaTurnoKeys: new Map<string, number>(),
        atividadeMap: new Map<string, number>(),
        operadorMap: new Map<string, number>(),
        estacaoMap: new Map<string, number>()
      };

    current.rows.push(row);
    const hour = hourNumber(row.hora);
    const hourKey = `${row.key || row.esteira}-${operationalDateKey(row)}-${hour}`;
    if (isMetaAteMomento(row)) {
      current.metaAtualKeys.set(hourKey, Math.max(current.metaAtualKeys.get(hourKey) ?? 0, row.metaHora));
    }
    current.metaTurnoKeys.set(hourKey, Math.max(current.metaTurnoKeys.get(hourKey) ?? 0, row.metaHora));
    current.atividadeMap.set(row.atividade || "N/A", (current.atividadeMap.get(row.atividade || "N/A") ?? 0) + row.shipments);
    current.operadorMap.set(row.nome || "N/A", (current.operadorMap.get(row.nome || "N/A") ?? 0) + row.shipments);
    current.estacaoMap.set(row.estacao || "N/A", (current.estacaoMap.get(row.estacao || "N/A") ?? 0) + row.shipments);
    byBelt.set(row.esteira, current);
  });

  return Array.from(byBelt.entries())
    .map(([esteira, item]) => {
      const real = item.rows.reduce((sum, row) => sum + row.shipments, 0);
      const metaAtual = Array.from(item.metaAtualKeys.values()).reduce((sum, value) => sum + value, 0);
      const metaTurno = Array.from(item.metaTurnoKeys.values()).reduce((sum, value) => sum + value, 0);
      return {
        esteira,
        real,
        metaAtual,
        metaTurno,
        eficiencia: efficiency(real, metaTurno),
        horas: buildHourRows(item.rows),
        atividades: topEntries(item.atividadeMap),
        operadores: topEntries(item.operadorMap),
        estacoes: topEntries(item.estacaoMap)
      };
    })
    .sort((a, b) => b.real - a.real);
}

function buildProductivity(rows: ProductivityRawRow[]): ProductivityDashboard {
  const horas = buildHourRows(rows);
  const esteiras = buildBeltRows(rows);
  const real = rows.reduce((sum, row) => sum + row.shipments, 0);
  const metaAtualMap = new Map<string, number>();
  rows.forEach((row) => {
    if (!isMetaAteMomento(row)) return;
    const hour = hourNumber(row.hora);
    const hourKey = `${row.key || row.esteira}-${operationalDateKey(row)}-${hour}`;
    metaAtualMap.set(hourKey, Math.max(metaAtualMap.get(hourKey) ?? 0, row.metaHora));
  });
  const metaAtual = Array.from(metaAtualMap.values()).reduce((sum, value) => sum + value, 0);
  const metaTurno = esteiras.reduce((sum, row) => sum + row.metaTurno, 0);

  return {
    atualizadoEm: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    linhas: rows,
    filtros: {
      datas: uniq(rows.map((row) => operationalDateKey(row))),
      horas: OPERATION_HOURS.map(hourLabel),
      turnos: uniq(rows.map((row) => row.turno)),
      esteiras: uniq(rows.map((row) => row.esteira)),
      atividades: uniq(rows.map((row) => row.atividade)),
      operadores: uniq(rows.map((row) => row.nome)),
      estacoes: uniq(rows.map((row) => row.estacao))
    },
    resumo: {
      real,
      metaAtual,
      metaTurno,
      eficiencia: efficiency(real, metaTurno),
      esteiras: esteiras.length
    },
    horas,
    esteiras
  };
}

function generateMockProductivityRows(): ProductivityRawRow[] {
  const today = saoPauloTodayKey();
  const random = createMockRandom(`live-prod-${today}`);
  // Cada esteira tem capacidade por hora, desempenho e equipe próprios, para que os
  // velocímetros, os gaps e o ranking de colaboradores fiquem diferentes entre si.
  const esteiras = [
    { nome: "ESTEIRA 01", capacidade: 400, desempenho: 1.05, equipe: 4 },
    { nome: "ESTEIRA 02", capacidade: 380, desempenho: 0.96, equipe: 4 },
    { nome: "ESTEIRA 03", capacidade: 420, desempenho: 1.09, equipe: 4 },
    { nome: "ESTEIRA 04", capacidade: 360, desempenho: 0.87, equipe: 3 },
    { nome: "PACKING MANUAL A", capacidade: 300, desempenho: 1.01, equipe: 3 },
    { nome: "PACKING MANUAL B", capacidade: 280, desempenho: 0.92, equipe: 3 }
  ];
  const turnos = [
    { turno: "T1", horas: [6, 7, 8, 9, 10, 11, 12, 13], ajuste: 0.05 },
    { turno: "T2", horas: [14, 15, 16, 17, 18, 19, 20, 21], ajuste: -0.01 },
    { turno: "T3", horas: [22, 23, 0, 1, 2, 3, 4, 5], ajuste: -0.06 }
  ];
  const firstNames = [
    "CARLOS", "MARIANA", "LUCAS", "FERNANDA", "RODRIGO", "JULIANA", "BRUNO", "BEATRIZ", "ALEXANDRE", "CAMILA", "DIEGO",
    "LETICIA", "RAFAEL", "PATRICIA", "THIAGO", "AMANDA", "GUSTAVO", "LARISSA", "FELIPE", "VANESSA", "EDUARDO"
  ];
  const lastNames = [
    "MENDES", "ROCHA", "BARRETO", "SOUZA", "PRADO", "RAMOS", "LIMA", "NEVES", "CARDOSO",
    "TEIXEIRA", "MOREIRA", "FREITAS", "ARAUJO", "PEREIRA", "CAMPOS", "MARTINS", "GOMES", "RIBEIRO"
  ];
  // Nome único para cada um dos 63 colaboradores (21 por turno): a cada volta na lista
  // de nomes o sobrenome é deslocado em 8 posições, então nenhuma combinação se repete.
  const operatorName = (index: number) =>
    `${firstNames[index % firstNames.length]} ${lastNames[(index + Math.floor(index / firstNames.length) * 8) % lastNames.length]}`;

  const rows: ProductivityRawRow[] = [];
  let operatorSeq = 0;

  turnos.forEach((turno) => {
    esteiras.forEach((esteira, eIdx) => {
      const desempenhoTurno = esteira.desempenho + turno.ajuste + random.between(-0.04, 0.04);
      const equipe = Array.from({ length: esteira.equipe }, (_, slot) => {
        const index = operatorSeq++;
        return {
          id: `OP${101 + index}`,
          nome: operatorName(index),
          estacao: `STA-${String(eIdx * 4 + slot + 1).padStart(2, "0")}`,
          atividade: esteira.nome.includes("PACKING") ? "Packing" : slot === 0 ? "Indução" : "Sorting",
          habilidade: random.between(0.82, 1.18)
        };
      });

      turno.horas.forEach((h) => {
        const metaHora = Math.round((esteira.capacidade * MOCK_HOUR_LOAD[h]) / 10) * 10;
        let shipments = metaHora * desempenhoTurno * (1 + random.between(-0.07, 0.07));
        // Parada pontual de equipamento derruba a produção da hora.
        if (random.chance(0.05)) shipments *= random.between(0.45, 0.7);
        shipments = Math.round(shipments);

        // Divide a produção da hora entre a equipe; às vezes um colaborador (no máximo um
        // por hora) está em pausa e não produz naquela hora.
        const ausente = random.chance(0.12) ? random.int(0, equipe.length - 1) : -1;
        const pesos = equipe.map((op, slot) => (slot === ausente ? 0 : op.habilidade * random.between(0.9, 1.1)));
        const totalPeso = pesos.reduce((sum, peso) => sum + peso, 0);
        const partes = pesos.map((peso) => Math.floor((shipments * peso) / totalPeso));
        partes[pesos.indexOf(Math.max(...pesos))] += shipments - partes.reduce((sum, parte) => sum + parte, 0);

        const hh = String(h).padStart(2, "0");
        equipe.forEach((op, slot) => {
          if (pesos[slot] === 0) return;
          rows.push({
            opsId: op.id,
            nome: op.nome,
            estacao: op.estacao,
            atividade: op.atividade,
            horasTrabalhadas: 1,
            hin: `${hh}:00`,
            hout: `${String((h + 1) % 24).padStart(2, "0")}:00`,
            // As horas de 0h a 5h pertencem ao dia operacional que começou às 6h de hoje.
            cutoffData: h < 6 ? addDays(today, 1) : today,
            hora: `${hh}h`,
            esteira: esteira.nome,
            shipments: partes[slot],
            turno: turno.turno,
            metaHora,
            key: `${esteira.nome}-${h}`
          });
        });
      });
    });
  });

  return rows;
}

export async function getProductivityReal(options?: { forceRefresh?: boolean }): Promise<ProductivityDashboard> {
  const spreadsheetId = getNewPageSpreadsheetId();
  if (!spreadsheetId) {
    return buildProductivity(generateMockProductivityRows());
  }
  try {
    return withComputedCache(
      {
        key: `productivity:v1:${spreadsheetId || "mock"}`,
        label: "Live Prod Esteiras",
        ttlMs: LIVE_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh
      },
      async () => {
        const rows = await readSheetRows("raw", PRODUCTIVITY_RAW_RANGE, spreadsheetId, {
          ttlMs: LIVE_CACHE_TTL_MS,
          forceRefresh: options?.forceRefresh,
          cacheLabel: "Live Prod Esteiras"
        });
        const mapped = rows.map(mapRawRow).filter((row) => row.esteira);
        return buildProductivity(mapped.length ? mapped : generateMockProductivityRows());
      }
    );
  } catch (error) {
    console.error("Erro ao carregar produtividade:", error);
    return buildProductivity(generateMockProductivityRows());
  }
}

