// AI maintenance map: source mapping and KPIs for Historico LH Outbound.
// UI is rendered by components/historico-outbound-page.tsx.
import { HISTORICO_CACHE_TTL_MS, getHistoricoOutboundSpreadsheetId, readSheetRows } from "./data-source";
import { withComputedCache } from "./computed-cache";
import { createMockRandom, mockClock, mockOperationalIndex, mockSaoPauloHour, mockWeekday } from "./mock-random";

const OPERATION_HOURS = Array.from({ length: 24 }, (_, index) => (index + 6) % 24);
const HISTORICO_OUTBOUND_RANGE = "A:BR";

export type HistoricoOutboundRow = {
  dataExpedicao: string;
  dataOperacional?: string;
  dataPlanejada: string;
  horaExpedicao: number;
  horaLabel: string;
  turno: "T1" | "T2" | "T3";
  statusAgrupado: string;
  solicitationBy: string;
  tripNumber: string;
  origin: string;
  destino: string;
  vehicleNumber: string;
  usedVehicle: string;
  totalOrders: number;
  ordersSaca: number;
  ordersScuttle: number;
  ordersPallet: number;
  ordersOthers: number;
  toSaca: number;
  toScuttle: number;
  toPallet: number;
  toOthers: number;
  toTotal: number;
  saidaOrigem: string;
  chegadaPlanejadaOrigem: string;
  partidaPlanejadaOrigem: string;
  chegadaRealizadaOrigem: string;
  partidaRealizadaOrigem: string;
  chegadaPlanejadaDestino: string;
  chegadaRealizadaDestino: string;
  unsealDatetime: string;
  unloadedDatetime: string;
  latestUpdate: string;
  statusCpt: string;
  statusEtaDestino: string;
  tempoDescargaHoras: number;
  tempoDescargaAjustadoHoras: number;
  classificacaoStatusViagem: string;
  contagemTosSacas: number;
  contagemTosScuttleOrPallet: number;
  contagemIdsSacas: number;
  contagemIdsScuttleOrPallets: number;
  contagemTosSacasNaoTransbordo: number;
  contagemTosScuttleOrPalletNaoTransbordo: number;
  contagemIdsSacasNaoTransbordo: number;
  contagemIdsScuttleOrPalletsNaoTransbordo: number;
  contagemTosSacasTransbordo: number;
  contagemTosScuttleOrPalletTransbordo: number;
  contagemIdsSacasTransbordo: number;
  contagemIdsScuttleOrPalletsTransbordo: number;
  contagemTosPOrPpNaoTransbordo: number;
  contagemTosPOrPpTransbordo: number;
  contagemTosMNaoTransbordo: number;
  contagemTosMTransbordo: number;
  contagemTosGNaoTransbordo: number;
  contagemTosGTransbordo: number;
  contagemTosBulkyOrUltrabulkyNaoTransbordo: number;
  contagemTosBulkyOrUltrabulkyTransbordo: number;
  contagemTosMais200NaoTransbordo: number;
  contagemTosMais200Transbordo: number;
  contagemIdsMais200NaoTransbordo: number;
  contagemIdsMais200Transbordo: number;
  tempoFilaMs: number;
  tempoDocaMs: number;
  tempoTotalMs: number;
};

export type HistoricoOutboundChartRow = {
  label: string;
  qtd: number;
};

export type HistoricoOutboundData = {
  atualizadoEm: string;
  erro?: {
    etapa: "variavel" | "permissao" | "leitura";
    mensagem: string;
    detalhe?: string;
  };
  filtros: {
    datas: string[];
    turnos: string[];
    destinos: string[];
    fluxos: string[];
  };
  linhas: HistoricoOutboundRow[];
};

function normalizeHeader(value: string) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function pick(row: Record<string, string>, ...columns: string[]) {
  const entries = Object.entries(row);
  const normalizedEntries = entries.map(([key, value]) => [normalizeHeader(key), value] as const);
  for (const col of columns) {
    const wanted = normalizeHeader(col);
    const found = normalizedEntries.find(([key, val]) => key === wanted && String(val ?? "").trim() !== "");
    if (found) return String(found[1] ?? "").trim();
  }
  return "";
}

function parseDateToExcelSerial(str: string) {
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= 1899 && year <= 2000) {
      const dateUtc = Date.UTC(year, month - 1, day);
      const epochUtc = Date.UTC(1899, 11, 30);
      const diffDays = Math.round((dateUtc - epochUtc) / (24 * 3600 * 1000));
      return diffDays >= 0 ? diffDays : 0;
    }
  }
  return null;
}

function numberValue(value: string) {
  const str = String(value ?? "").trim();
  if (!str) return 0;
  const excelSerial = parseDateToExcelSerial(str);
  if (excelSerial !== null) {
    return excelSerial;
  }
  const normalized = str
    .replace(/\./g, "")
    .replace(",", ".")
    .replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeDateKey(value: string) {
  const raw = String(value ?? "").trim();
  const iso = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;

  const br = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;

  return raw;
}

function parseDateMs(value: string) {
  const raw = String(value ?? "").trim();
  const iso = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (iso) {
    return Date.UTC(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3]),
      Number(iso[4] ?? 0),
      Number(iso[5] ?? 0),
      Number(iso[6] ?? 0)
    );
  }

  const br = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (br) {
    return Date.UTC(
      Number(br[3]),
      Number(br[2]) - 1,
      Number(br[1]),
      Number(br[4] ?? 0),
      Number(br[5] ?? 0),
      Number(br[6] ?? 0)
    );
  }

  return null;
}

function hourNumber(value: string) {
  const parsedDate = parseDateMs(value);
  if (parsedDate !== null) return new Date(parsedDate).getUTCHours();
  const match = String(value ?? "").match(/(\d{1,2})(?::\d{2})?/);
  const parsed = match ? Number(match[1]) : -1;
  return Number.isFinite(parsed) ? ((parsed % 24) + 24) % 24 : -1;
}

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}`;
}

function turnoFromHour(hour: number): "T1" | "T2" | "T3" {
  if (hour >= 6 && hour < 14) return "T1";
  if (hour >= 14 && hour < 22) return "T2";
  return "T3";
}

function normalizeText(value: string, fallback = "-") {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function uniq(values: string[]) {
  return Array.from(new Set(values.filter(Boolean).filter((value) => value !== "-"))).sort((a, b) => a.localeCompare(b));
}

function durationBetweenMs(start: string, end: string) {
  const startMs = parseDateMs(start);
  const endMs = parseDateMs(end);
  if (startMs === null || endMs === null || endMs < startMs) return 0;
  return endMs - startMs;
}

function operationalDateKey(dateKey: string, hour: number) {
  const normalized = normalizeDateKey(dateKey);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return normalized;
  if (hour >= 6) return normalized;

  const [year, month, day] = normalized.split("-").map(Number);
  const previousDay = new Date(Date.UTC(year, month - 1, day - 1));
  const prevYear = previousDay.getUTCFullYear();
  const prevMonth = String(previousDay.getUTCMonth() + 1).padStart(2, "0");
  const prevDay = String(previousDay.getUTCDate()).padStart(2, "0");
  return `${prevYear}-${prevMonth}-${prevDay}`;
}

function mapRow(row: Record<string, string>): HistoricoOutboundRow {
  const rawDataAjustada = pick(row, "data_expedicao_ajustada_6_horas");
  const rawDataDia = pick(row, "data_expedicao_dia");
  const dataPlanejadaRaw = pick(row, "data_planejada_ajustada_6_horas", "chegada_planejada_destino", "chegada_planejada_origem");
  const unloadedDatetime = pick(row, "unloaded_datetime");
  const unsealDatetime = pick(row, "unseal_datetime");
  const chegadaRealizadaDestino = pick(row, "chegada_realizada_destino");
  const partidaRealizadaOrigem = pick(row, "partida_realizada_origem");
  const horaExpedicao = hourNumber(partidaRealizadaOrigem || rawDataAjustada || unloadedDatetime || pick(row, "saida_origem"));
  const dataExpedicao = rawDataAjustada
    ? normalizeDateKey(rawDataAjustada)
    : (rawDataDia ? operationalDateKey(rawDataDia, horaExpedicao) : "");
  const dataOperacional = dataExpedicao;

  const toSaca = numberValue(pick(row, "to_saca"));
  const toScuttle = numberValue(pick(row, "to_scuttle"));
  const toPallet = numberValue(pick(row, "to_pallet"));
  const toOthers = numberValue(pick(row, "to_others"));
  const sumToTotal = toSaca + toScuttle + toPallet + toOthers;
  const rawToTotal = numberValue(pick(row, "to_total"));
  const toTotal = sumToTotal > 0 ? sumToTotal : rawToTotal;

  const ordersSaca = numberValue(pick(row, "orders_saca"));
  const ordersScuttle = numberValue(pick(row, "orders_scuttle"));
  const ordersPallet = numberValue(pick(row, "orders_pallet"));
  const ordersOthers = numberValue(pick(row, "orders_others"));
  const totalOrders = numberValue(pick(row, "total_orders"));

  // No Outbound:
  // Geral usa diretamente as colunas oficiais de unitizadores to_saca e orders_saca
  const contagemTosSacas = toSaca;
  const contagemIdsSacas = ordersSaca;
  const contagemTosScuttleOrPallet = toScuttle + toPallet;
  const contagemIdsScuttleOrPallets = ordersScuttle + ordersPallet;

  return {
    dataExpedicao,
    dataOperacional,
    dataPlanejada: normalizeDateKey(dataPlanejadaRaw),
    horaExpedicao,
    horaLabel: hourLabel(horaExpedicao),
    turno: turnoFromHour(horaExpedicao),
    statusAgrupado: normalizeText(pick(row, "status_agrupado")),
    solicitationBy: normalizeText(pick(row, "solicitation_by")),
    tripNumber: normalizeText(pick(row, "trip_number", "LH Trip Number")),
    origin: normalizeText(pick(row, "origin_station_code")),
    destino: normalizeText(pick(row, "destination_station_code")),
    vehicleNumber: normalizeText(pick(row, "vehicle_number")),
    usedVehicle: normalizeText(pick(row, "used_vehicle")),
    totalOrders,
    ordersSaca,
    ordersScuttle,
    ordersPallet,
    ordersOthers,
    toSaca,
    toScuttle,
    toPallet,
    toOthers,
    toTotal,
    saidaOrigem: normalizeText(pick(row, "saida_origem")),
    chegadaPlanejadaOrigem: normalizeText(pick(row, "chegada_planejada_origem")),
    partidaPlanejadaOrigem: normalizeText(pick(row, "partida_planejada_origem")),
    chegadaRealizadaOrigem: normalizeText(pick(row, "chegada_realizada_origem")),
    partidaRealizadaOrigem: normalizeText(partidaRealizadaOrigem),
    chegadaPlanejadaDestino: normalizeText(pick(row, "chegada_planejada_destino")),
    chegadaRealizadaDestino: normalizeText(chegadaRealizadaDestino),
    unsealDatetime: normalizeText(unsealDatetime),
    unloadedDatetime: normalizeText(unloadedDatetime),
    latestUpdate: normalizeText(pick(row, "latest_update")),
    statusCpt: normalizeText(pick(row, "status_cpt")),
    statusEtaDestino: normalizeText(pick(row, "status_eta_destino")),
    tempoDescargaHoras: numberValue(pick(row, "tempo_descarga_horas")),
    tempoDescargaAjustadoHoras: numberValue(pick(row, "tempo_descarga_ajustado_horas")),
    classificacaoStatusViagem: normalizeText(pick(row, "classificacao_status_viagem")),
    contagemTosSacas,
    contagemTosScuttleOrPallet,
    contagemIdsSacas,
    contagemIdsScuttleOrPallets,
    contagemTosSacasNaoTransbordo: numberValue(pick(row, "contagem_tos_sacas_nao_transbordo")),
    contagemTosScuttleOrPalletNaoTransbordo: numberValue(
      pick(row, "contagem_tos_scuttle_or_pallet_nao_transbordo", "contagem_tos_scuttle_or_pallets_nao_transbordo")
    ),
    contagemIdsSacasNaoTransbordo: numberValue(pick(row, "contagem_ids_sacas_nao_transbordo")),
    contagemIdsScuttleOrPalletsNaoTransbordo: numberValue(
      pick(row, "contagem_ids_scuttle_or_pallets_nao_transbordo", "contagem_ids_scuttle_or_pallet_nao_transbordo")
    ),
    contagemTosSacasTransbordo: numberValue(pick(row, "contagem_tos_sacas_transbordo")),
    contagemTosScuttleOrPalletTransbordo: numberValue(
      pick(row, "contagem_tos_scuttle_or_pallet_transbordo", "contagem_tos_scuttle_or_pallets_transbordo")
    ),
    contagemIdsSacasTransbordo: numberValue(pick(row, "contagem_ids_sacas_transbordo")),
    contagemIdsScuttleOrPalletsTransbordo: numberValue(
      pick(row, "contagem_ids_scuttle_or_pallets_transbordo", "contagem_ids_scuttle_or_pallet_transbordo")
    ),
    contagemTosPOrPpNaoTransbordo: numberValue(pick(row, "contagem_tos_p_or_pp_nao_transbordo")),
    contagemTosPOrPpTransbordo: numberValue(pick(row, "contagem_tos_p_or_pp_transbordo")),
    contagemTosMNaoTransbordo: numberValue(pick(row, "contagem_tos_m_nao_transbordo")),
    contagemTosMTransbordo: numberValue(pick(row, "contagem_tos_m_transbordo")),
    contagemTosGNaoTransbordo: numberValue(pick(row, "contagem_tos_g_nao_transbordo")),
    contagemTosGTransbordo: numberValue(pick(row, "contagem_tos_g_transbordo")),
    contagemTosBulkyOrUltrabulkyNaoTransbordo: numberValue(pick(row, "contagem_tos_bulky_or_ultrabulky_nao_transbordo")),
    contagemTosBulkyOrUltrabulkyTransbordo: numberValue(pick(row, "contagem_tos_bulky_or_ultrabulky_transbordo")),
    contagemTosMais200NaoTransbordo: numberValue(pick(row, "contagem_tos_mais_200_nao_transbordo")),
    contagemTosMais200Transbordo: numberValue(pick(row, "contagem_tos_mais_200_transbordo")),
    contagemIdsMais200NaoTransbordo: numberValue(pick(row, "contagem_ids_mais_200_nao_transbordo")),
    contagemIdsMais200Transbordo: numberValue(pick(row, "contagem_ids_mais_200_transbordo")),
    tempoFilaMs: durationBetweenMs(chegadaRealizadaDestino, unsealDatetime),
    tempoDocaMs: durationBetweenMs(unsealDatetime, unloadedDatetime),
    tempoTotalMs: durationBetweenMs(chegadaRealizadaDestino, unloadedDatetime)
  };
}

export function generateMockHistoricoOutboundData(): HistoricoOutboundData {
  const destinations = [
    "HUB_CAMPINAS_01",
    "HUB_CURITIBA_02",
    "HUB_RIO_01",
    "HUB_BH_03",
    "HUB_FLORIPA_01",
    "HUB_GOIANIA_01",
    "HUB_SALVADOR_01",
    "HUB_VITORIA_01",
    "HUB_POUSO_ALEGRE_01"
  ];
  // O tipo de veículo define a faixa de pedidos da viagem.
  const vehicleProfiles = [
    { tipo: "CARRETA", minOrders: 2400, maxOrders: 3800 },
    { tipo: "TRUCK", minOrders: 1300, maxOrders: 2400 },
    { tipo: "BITREM", minOrders: 3600, maxOrders: 5200 },
    { tipo: "TOCO", minOrders: 700, maxOrders: 1300 }
  ];
  const vehicleWeights = [4.5, 3, 1.2, 1.3];
  const plates = ["TRK-4B11", "CAR-2C77", "BIT-9A32", "TRK-5E90", "CAR-7F43", "TOCO-1D20", "CAR-8H65"];
  // Peso de expedições por hora do dia (índice 0 = 0h): picos antes dos cortes da
  // manhã (5h-7h), do almoço (12h-13h) e da noite (19h-21h).
  const departureWeights = [
    0.8, 0.6, 0.5, 0.6, 0.9, 1.3, 1.5, 1.2, 0.8, 0.6, 0.7, 1.0,
    1.3, 1.2, 0.9, 0.7, 0.8, 1.0, 1.2, 1.45, 1.6, 1.5, 1.2, 1.0
  ];
  // Volume por dia da semana (0 = domingo): terça a sexta concentram a expedição.
  const weekdayFactor = [0.7, 1.05, 1.12, 1.08, 1.02, 1.1, 0.82];

  const today = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
    year: "numeric"
  }).format(new Date());
  const currentIndex = mockOperationalIndex(mockSaoPauloHour());

  const dates: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }

  const linhas: HistoricoOutboundRow[] = [];
  let tripSeq = 200;

  dates.forEach((dateStr) => {
    // Uma semente por data: os dias passados não mudam quando um novo dia entra na janela.
    const random = createMockRandom(`historico-outbound-${dateStr}`);
    const isToday = dateStr === today;
    const tripsPerDay = Math.max(6, Math.round(random.between(10, 14) * weekdayFactor[mockWeekday(dateStr)]));
    const allTrips = Array.from({ length: tripsPerDay }, () => ({
      hour: random.weightedIndex(departureWeights),
      minute: random.int(0, 59)
    })).sort((a, b) => mockOperationalIndex(a.hour) - mockOperationalIndex(b.hour) || a.minute - b.minute);
    // Hoje só entram as viagens até a hora atual; as últimas ainda estão carregando ou aguardando.
    const trips = isToday ? allTrips.filter((trip) => mockOperationalIndex(trip.hour) <= currentIndex) : allTrips;

    trips.forEach((trip, index) => {
      tripSeq += 1;
      const hour = trip.hour;
      const turno: "T1" | "T2" | "T3" = hour >= 6 && hour < 14 ? "T1" : hour >= 14 && hour < 22 ? "T2" : "T3";
      const destino = random.pick(destinations);
      const vehicle = vehicleProfiles[random.weightedIndex(vehicleWeights)];
      const plate = random.pick(plates);
      const remaining = trips.length - index;
      const statusAgrupado = isToday && remaining === 1 ? "Aguardando" : isToday && remaining <= 3 ? "Em Carregamento" : "Expedido";

      const totalOrders = random.int(vehicle.minOrders, vehicle.maxOrders);
      // Cerca de 5% das viagens vêm só com scuttle e pallet, sem sacas.
      const semSaca = random.chance(0.05);
      const ordersSaca = semSaca ? 0 : Math.round(totalOrders * random.between(0.5, 0.66));
      const ordersScuttle = Math.round(totalOrders * (semSaca ? random.between(0.55, 0.7) : random.between(0.22, 0.32)));
      const ordersPallet = totalOrders - ordersSaca - ordersScuttle;

      const toSaca = semSaca ? 0 : Math.max(1, Math.round(ordersSaca / random.between(14, 28)));
      const toScuttle = Math.max(1, Math.round(ordersScuttle / random.between(28, 40)));
      const toPallet = Math.max(1, Math.round(ordersPallet / random.between(40, 60)));
      const toTotal = toSaca + toScuttle + toPallet;

      // Espera maior nos picos de expedição e alguns casos fora do padrão.
      const isPeak = departureWeights[hour] >= 1.3;
      let tempoFilaMin = random.between(6, 24) + (isPeak ? random.between(6, 22) : 0);
      if (random.chance(0.06)) tempoFilaMin += random.between(35, 80);
      tempoFilaMin = Math.round(tempoFilaMin);
      // Carregamento proporcional ao volume, com algumas paradas longas.
      let tempoCarregamentoMin = 22 + totalOrders / 65 + random.between(-8, 12);
      if (random.chance(0.06)) tempoCarregamentoMin += random.between(20, 45);
      tempoCarregamentoMin = Math.round(tempoCarregamentoMin);

      const partidaMin = hour * 60 + trip.minute;
      // A maior parte sai no horário; cerca de 15% das viagens saem com atraso.
      const atrasoPartidaMin = random.chance(0.15) ? random.int(21, 60) : random.int(-20, 18);
      const chegadaOrigemMin = partidaMin - tempoFilaMin - tempoCarregamentoMin;
      const chegadaDestinoMin = partidaMin + random.int(240, 540);
      const atrasoDestinoMin = random.int(-25, 40);
      const unsealMin = chegadaDestinoMin + random.int(10, 40);
      const cptStatus = atrasoPartidaMin > 20 ? "Atrasado" : atrasoPartidaMin < -10 ? "Adiantado" : "No Prazo";
      const etaStatus = atrasoDestinoMin > 15 ? "Atrasado" : atrasoDestinoMin < -15 ? "Adiantado" : "No Prazo";

      const tosMais200 = random.int(0, 4);

      linhas.push({
        dataExpedicao: dateStr,
        dataOperacional: dateStr,
        dataPlanejada: dateStr,
        horaExpedicao: hour,
        horaLabel: `${String(hour).padStart(2, "0")}:00`,
        turno,
        statusAgrupado,
        solicitationBy: random.chance(0.35) ? "LH_FIELD" : "LH_PLANNING",
        tripNumber: `LT-OUT-${dateStr.replace(/-/g, "").slice(2)}-${String(tripSeq).slice(-3)}`,
        origin: "HUB_CENTRAL_01",
        destino,
        vehicleNumber: plate,
        usedVehicle: vehicle.tipo,
        totalOrders,
        ordersSaca,
        ordersScuttle,
        ordersPallet,
        ordersOthers: 0,
        toSaca,
        toScuttle,
        toPallet,
        toOthers: 0,
        toTotal,
        saidaOrigem: mockClock(partidaMin),
        chegadaPlanejadaOrigem: mockClock(chegadaOrigemMin - random.int(-10, 20)),
        partidaPlanejadaOrigem: mockClock(partidaMin - atrasoPartidaMin),
        chegadaRealizadaOrigem: mockClock(chegadaOrigemMin),
        partidaRealizadaOrigem: mockClock(partidaMin),
        chegadaPlanejadaDestino: mockClock(chegadaDestinoMin - atrasoDestinoMin),
        chegadaRealizadaDestino: mockClock(chegadaDestinoMin),
        unsealDatetime: mockClock(unsealMin),
        unloadedDatetime: mockClock(unsealMin + random.int(40, 90)),
        latestUpdate: mockClock(partidaMin + random.int(2, 15)),
        statusCpt: cptStatus,
        statusEtaDestino: etaStatus,
        tempoDescargaHoras: Math.round((tempoCarregamentoMin / 60) * 100) / 100,
        tempoDescargaAjustadoHoras: Math.round((tempoCarregamentoMin / 60) * 100) / 100,
        classificacaoStatusViagem: statusAgrupado === "Expedido" ? "CONCLUIDO" : "EM ANDAMENTO",
        contagemTosSacas: toSaca,
        contagemTosScuttleOrPallet: toScuttle + toPallet,
        contagemIdsSacas: ordersSaca,
        contagemIdsScuttleOrPallets: ordersScuttle + ordersPallet,
        contagemTosSacasNaoTransbordo: toSaca,
        contagemTosScuttleOrPalletNaoTransbordo: toScuttle + toPallet,
        contagemIdsSacasNaoTransbordo: ordersSaca,
        contagemIdsScuttleOrPalletsNaoTransbordo: ordersScuttle + ordersPallet,
        contagemTosSacasTransbordo: 0,
        contagemTosScuttleOrPalletTransbordo: 0,
        contagemIdsSacasTransbordo: 0,
        contagemIdsScuttleOrPalletsTransbordo: 0,
        contagemTosPOrPpNaoTransbordo: Math.round(toSaca * random.between(0.34, 0.46)),
        contagemTosPOrPpTransbordo: 0,
        contagemTosMNaoTransbordo: Math.round(toSaca * random.between(0.28, 0.36)),
        contagemTosMTransbordo: 0,
        contagemTosGNaoTransbordo: Math.round(toSaca * random.between(0.18, 0.28)),
        contagemTosGTransbordo: 0,
        contagemTosBulkyOrUltrabulkyNaoTransbordo: toPallet,
        contagemTosBulkyOrUltrabulkyTransbordo: 0,
        contagemTosMais200NaoTransbordo: tosMais200,
        contagemTosMais200Transbordo: 0,
        contagemIdsMais200NaoTransbordo: tosMais200 * random.int(10, 18),
        contagemIdsMais200Transbordo: 0,
        tempoFilaMs: tempoFilaMin * 60 * 1000,
        tempoDocaMs: tempoCarregamentoMin * 60 * 1000,
        tempoTotalMs: (tempoFilaMin + tempoCarregamentoMin) * 60 * 1000
      });
    });
  });

  return {
    atualizadoEm: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    filtros: {
      datas: dates,
      turnos: ["T1", "T2", "T3"],
      destinos: destinations,
      fluxos: ["Expedido", "Em Carregamento", "Aguardando"]
    },
    linhas
  };
}

export function emptyHistoricoOutboundData(erro?: HistoricoOutboundData["erro"]): HistoricoOutboundData {
  return generateMockHistoricoOutboundData();
}

export async function getHistoricoOutboundData(options?: { forceRefresh?: boolean }): Promise<HistoricoOutboundData> {
  const spreadsheetId = getHistoricoOutboundSpreadsheetId();

  if (!spreadsheetId) {
    return generateMockHistoricoOutboundData();
  }

  try {
    return await withComputedCache<HistoricoOutboundData>(
      {
        key: `historico-outbound:v2:${spreadsheetId}`,
        label: "Historico LH Outbound",
        ttlMs: HISTORICO_CACHE_TTL_MS,
        forceRefresh: options?.forceRefresh
      },
      async () => {
        const rawRows = await readSheetRows("hist", HISTORICO_OUTBOUND_RANGE, spreadsheetId, {
          ttlMs: HISTORICO_CACHE_TTL_MS,
          forceRefresh: options?.forceRefresh,
          cacheLabel: "Historico LH Outbound"
        });
        const linhas = rawRows
          .map(mapRow)
          .filter((row) => row.tripNumber !== "-" || row.destino !== "-" || row.totalOrders > 0 || row.toTotal > 0);

        if (linhas.length === 0) {
          return generateMockHistoricoOutboundData();
        }

        return {
          atualizadoEm: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
          filtros: {
            datas: uniq(linhas.map((row) => row.dataExpedicao)),
            turnos: ["T1", "T2", "T3"],
            destinos: uniq(linhas.map((row) => row.destino)),
            fluxos: uniq(linhas.map((row) => row.statusAgrupado))
          },
          linhas
        };
      }
    );
  } catch (error) {
    return generateMockHistoricoOutboundData();
  }
}
