/**
 * Leftover Control · Monitoramento (Google Apps Script, V8)
 *
 * Réplica de portfólio da tela de Monitoramento do Leftover Control. A regra de negócio
 * (buildDashboardFromTables_ em diante) é a mesma da versão em produção. A diferença está
 * na leitura: em vez das abas db_all, tos_packed e code, buildMockTables_ gera tabelas
 * sintéticas com os mesmos cabeçalhos, com horários relativos ao momento da leitura.
 * Destinos, viagens, placas, motoristas e transportadoras são fictícios.
 *
 * O mesmo arquivo roda no navegador na demonstração do portfólio (gerar-demo.mjs): por isso
 * só doGet, o cache e a trava usam serviços do Apps Script, e o cache e a trava são opcionais.
 */

const LEFTOVER_CONFIG = Object.freeze({
  LEAD_TIME_HOURS: 1,
  PLANNING_HORIZON_HOURS: 12,
  TIMEZONE: 'America/Sao_Paulo',
  CACHE_VERSION: 'leftover-v27-portfolio-sintetico',
  CACHE_TTL_SECONDS: 600,
  CACHE_CHUNK_SIZE: 70000,
  MAX_CACHE_CHUNKS: 80,
  MAX_DETAIL_TOS: 500,
  CLOSED_STATUS_TERMS: Object.freeze([
    'cancel', 'closed', 'completed', 'conclu', 'departed', 'encerr', 'finaliz', 'finished'
  ]),
  VEHICLE_CAPACITIES: Object.freeze([
    Object.freeze({type: 'HR', capacity: 6}),
    Object.freeze({type: '3/4', capacity: 8}),
    Object.freeze({type: 'TOCO', capacity: 14}),
    Object.freeze({type: 'TRUCK', capacity: 16}),
    Object.freeze({type: 'CARRETA', capacity: 28})
  ])
});

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Leftover Control')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getDashboardData(forceRefresh) {
  const cacheKey = 'leftover-dashboard:' + LEFTOVER_CONFIG.CACHE_VERSION;
  if (forceRefresh !== true) {
    const cached = readDashboardCache_(cacheKey);
    if (cached) return cached;
  }

  // LockService só existe no Apps Script; na demonstração do portfólio a leitura segue sem trava.
  const lock = typeof LockService !== 'undefined' ? LockService.getScriptLock() : null;
  const locked = lock ? lock.tryLock(8000) : false;
  try {
    if (forceRefresh !== true) {
      const cachedAfterLock = readDashboardCache_(cacheKey);
      if (cachedAfterLock) return cachedAfterLock;
    }

    // Na versão em produção, estas três tabelas são lidas das abas db_all, tos_packed e code.
    const tables = buildMockTables_(Date.now());
    const payload = buildDashboardFromTables_(
      tables.trips,
      tables.packed,
      [],
      tables.codes,
      'Dados sintéticos · db_all + tos_packed + code'
    );
    writeDashboardCache_(cacheKey, payload);
    return payload;
  } finally {
    if (locked) lock.releaseLock();
  }
}

// ==========================================
// DADOS SINTÉTICOS (substituem as abas db_all, tos_packed e code)
// ==========================================
// Cada destino tem um cenário fixo, com horários relativos à leitura. Assim a tela sempre
// mostra risco crítico (CPT em menos de 1h), CPT vencido (TOs que ficaram de uma viagem que
// já saiu), destinos sem risco, as recomendações de veículo e TOs sem viagem programada.
//   next: minutos até o próximo STD · status: status da próxima viagem · veh: veículo dela
//   juntos: outros veículos no mesmo STD · depois: [minutos, veículo] de viagens seguintes
//   prev: minutos desde a partida de uma viagem anterior · risco: TOs que perdem o corte
//   tipos: TOs prontas (Packed) por tipo · packing: TOs ainda em Packing por tipo
const MOCK_LEFTOVER = Object.freeze({
  DESTINOS: Object.freeze([
    {code: 'LMH-CPS', name: 'Hub Campinas', next: 35, status: 'Loading', veh: 'Carreta', risco: 6,
      tipos: {saca: 16, sorter: 6, pallet: 8, scuttle: 7, volumoso: 3}, packing: {pallet: 2, scuttle: 2}},
    {code: 'LMH-SJC', name: 'Hub São José dos Campos', next: 45, status: 'Arrived', veh: 'Truck', risco: 4,
      tipos: {saca: 12, sorter: 4, pallet: 10, scuttle: 9, volumoso: 4}, packing: {pallet: 3}},
    {code: 'LMH-PPR', name: 'Hub Presidente Prudente', next: 22, status: 'Loading', veh: 'HR', risco: 2,
      tipos: {saca: 5, pallet: 3, scuttle: 2}, packing: {pallet: 1}},
    {code: 'LMH-RPO', name: 'Hub Ribeirão Preto', prev: 75, next: 190, status: 'Assigned', veh: 'Carreta', risco: 7,
      tipos: {saca: 10, pallet: 6, scuttle: 5, volumoso: 2}, packing: {pallet: 2}},
    {code: 'LMH-PIR', name: 'Hub Piracicaba', prev: 130, next: 300, status: 'Assigned', veh: 'Truck', risco: 3,
      tipos: {saca: 11, sorter: 3, pallet: 8, scuttle: 5, volumoso: 2}, packing: {scuttle: 1}},
    {code: 'LMH-SOR', name: 'Hub Sorocaba', next: 100, status: 'Assigned', veh: 'Toco',
      tipos: {saca: 8, pallet: 4, scuttle: 3, volumoso: 1}, packing: {scuttle: 2}},
    {code: 'LMH-SAN', name: 'Hub Santos', next: 150, status: 'Assigned', veh: 'Truck', juntos: ['Toco'],
      tipos: {saca: 9, pallet: 5, scuttle: 4, volumoso: 2}},
    {code: 'LMH-BAU', name: 'Hub Bauru', next: 240, status: 'Assigned', veh: 'Carreta',
      tipos: {saca: 7, pallet: 2, scuttle: 2, volumoso: 1}, packing: {pallet: 1}},
    {code: 'LMH-JND', name: 'Hub Jundiaí', next: 360, status: 'Assigned', veh: '3/4',
      tipos: {saca: 9, sorter: 5, scuttle: 2}},
    {code: 'LMH-ARQ', name: 'Hub Araraquara', next: 420, status: 'Assigned', veh: 'Utilitário',
      tipos: {saca: 6, pallet: 3, scuttle: 2}},
    {code: 'LMH-SJR', name: 'Hub São José do Rio Preto', next: 540, status: 'Assigned', veh: 'Carreta', depois: [[900, 'Truck']],
      tipos: {saca: 14, pallet: 9, scuttle: 6, volumoso: 3}, packing: {pallet: 3, volumoso: 1}},
    {code: 'LMH-MAR', name: 'Hub Marília', next: 660, status: 'Assigned', veh: 'Truck',
      tipos: {saca: 8, pallet: 9, scuttle: 6, volumoso: 3}, packing: {pallet: 2}},
    // Sem viagem programada: aparecem no alerta de TOs sem viagem.
    {code: 'LMH-ITU', name: 'Hub Itu', tipos: {saca: 5, pallet: 2, scuttle: 2}},
    {code: 'LMH-ATB', name: 'Hub Atibaia', prev: 95, tipos: {saca: 3, pallet: 1}}
  ]),
  // [nome no Pack_Name, pedidos mínimos, pedidos máximos, método de packing]
  TIPOS: Object.freeze({
    saca: ['Saca', 18, 42, 'Manual'],
    sorter: ['Saca Sorter', 25, 55, 'Sorter'],
    pallet: ['Pallet', 80, 160, 'Manual'],
    scuttle: ['Scuttle', 35, 80, 'Manual'],
    volumoso: ['Volumoso', 4, 14, 'Manual']
  }),
  MOTORISTAS: ['Ricardo Almeida', 'Paulo Henrique', 'Marcos Vieira', 'André Lopes', 'Sérgio Nunes', 'Fábio Rocha', 'Luís Carvalho', 'Rogério Pinto'],
  TRANSPORTADORAS: ['Transportadora Alfa', 'Transportadora Beta', 'Rota Sul Logística', 'Frota própria'],
  OPERADORES: ['Carlos M.', 'Juliana R.', 'Bruno T.', 'Patrícia L.', 'Diego S.', 'Fernanda A.']
});

function buildMockTables_(nowMs) {
  // Âncora em blocos de 5 min: a mesma leitura repetida no bloco devolve os mesmos números.
  const anchor = Math.floor(nowMs / 300000) * 300000;
  const now = new Date(anchor);
  const dayKey = now.getFullYear() + '-' + mockPad_(now.getMonth() + 1) + '-' + mockPad_(now.getDate());
  const ymd = String(now.getFullYear()).slice(2) + mockPad_(now.getMonth() + 1) + mockPad_(now.getDate());
  const minute = 60000;
  const at = offsetMin => new Date(anchor + offsetMin * minute);

  const trips = [[
    'Trip', 'STD', 'Dest', 'destino', 'Minimo ado', 'Sts', 'Trn', 'Veh', 'Plt', 'STA', 'ATA', 'ATD', 'ETA', 'ETD',
    'Dock', 'LoadT', 'Dr', 'Src', 'Cls', 'Ag', 'Upd', 'Op', 'Asg', 'TPck', 'OPck', 'TLd', 'OLd', 'Ont'
  ]];
  const packed = [[
    'TO Number', 'TO Status', 'station_code', 'Receiver Name', 'Receiver Station Type', 'TO Order Quantity', 'Operator',
    'Create Time', 'Complete Time', 'Journey Type', 'Staging Area ID', 'Packing Method', 'esteira_nome', 'ilha', 'Pack_Name', 'Rua'
  ]];
  const codes = [['station_name', 'station_code']];
  let tripSeq = 100;
  let toSeq = 10000;

  MOCK_LEFTOVER.DESTINOS.forEach(dest => {
    const rnd = mockRandom_(dayKey + '|' + dest.code);
    codes.push([dest.name, dest.code]);

    const addTrip = (stdMin, vehicle, status, departed) => {
      tripSeq++;
      const std = at(stdMin);
      const arrived = status === 'Arrived' || status === 'Loading';
      const loadedTos = status === 'Loading' ? mockInt_(rnd, 6, 14) : 0;
      trips.push([
        'LT' + ymd + tripSeq,
        std,
        dest.name,
        dest.code,
        mockClock_(new Date(std.getTime() + mockInt_(rnd, 240, 360) * minute)),
        departed ? 'Departed' : status,
        mockShift_(std),
        vehicle,
        mockPick_(rnd, ['TRK', 'CAR', 'BIT', 'VAN']) + '-' + mockInt_(rnd, 1, 9) + mockPick_(rnd, ['A', 'B', 'C', 'D', 'E', 'F']) + mockPad_(mockInt_(rnd, 10, 99)),
        at(stdMin - 120),
        arrived || departed ? at(Math.min(stdMin - 120 + mockInt_(rnd, -15, 30), -5)) : '',
        departed ? at(stdMin + mockInt_(rnd, 3, 18)) : '',
        at(stdMin - 120),
        std,
        arrived || departed ? 'DOCA ' + mockPad_(mockInt_(rnd, 1, 24)) : '',
        status === 'Loading' ? at(-mockInt_(rnd, 10, 25)) : '',
        mockPick_(rnd, MOCK_LEFTOVER.MOTORISTAS),
        rnd() < 0.7 ? 'LH_PLANNING' : 'LH_FIELD',
        'Linehaul',
        mockPick_(rnd, MOCK_LEFTOVER.TRANSPORTADORAS),
        at(-mockInt_(rnd, 1, 9)),
        mockPick_(rnd, MOCK_LEFTOVER.OPERADORES),
        at(stdMin - 360),
        loadedTos ? loadedTos + mockInt_(rnd, 4, 12) : 0,
        loadedTos ? loadedTos * mockInt_(rnd, 30, 45) + mockInt_(rnd, 80, 200) : 0,
        loadedTos,
        loadedTos * mockInt_(rnd, 30, 45),
        departed ? 'Departed' : ''
      ]);
    };

    if (dest.prev != null) addTrip(-dest.prev, dest.veh || 'Truck', 'Departed', true);
    if (dest.next != null) {
      addTrip(dest.next, dest.veh, dest.status, false);
      (dest.juntos || []).forEach(vehicle => addTrip(dest.next, vehicle, 'Assigned', false));
      (dest.depois || []).forEach(item => addTrip(item[0], item[1], 'Assigned', false));
    }

    // Corte de referência: 1h antes do próximo STD quando ele já está a menos de 1h (risco crítico),
    // ou 1h antes da viagem que já saiu (CPT vencido). TOs prontas antes dele ficam em risco.
    const leadMin = LEFTOVER_CONFIG.LEAD_TIME_HOURS * 60;
    const cutoffMin = dest.next != null && dest.next <= leadMin ? dest.next - leadMin
      : dest.prev != null ? -dest.prev - leadMin
      : null;
    let riskLeft = dest.risco || 0;

    const addTo = (typeKey, status) => {
      toSeq++;
      const def = MOCK_LEFTOVER.TIPOS[typeKey];
      let completeMin = null;
      if (status === 'Packed') {
        if (cutoffMin == null) completeMin = -mockInt_(rnd, 3, 240);
        else if (riskLeft > 0) { riskLeft--; completeMin = cutoffMin - mockInt_(rnd, 3, 150); }
        else completeMin = mockInt_(rnd, cutoffMin + 2, -1);
      }
      const createMin = status === 'Packed' ? completeMin - mockInt_(rnd, 10, 90) : -mockInt_(rnd, 5, 60);
      const bulky = typeKey === 'pallet' || typeKey === 'volumoso';
      const withStreet = rnd() < (bulky ? 0.7 : 0.2);
      packed.push([
        'TO' + ymd + toSeq,
        status,
        dest.code,
        dest.name,
        'LM Hub',
        mockInt_(rnd, def[1], def[2]),
        mockPick_(rnd, MOCK_LEFTOVER.OPERADORES),
        at(createMin),
        completeMin == null ? '' : at(completeMin),
        'Linehaul',
        'STG-' + mockPad_(mockInt_(rnd, 1, 18)),
        def[3],
        'Esteira ' + mockPad_(mockInt_(rnd, 1, 4)),
        rnd() < 0.25 ? 'ALOCADO' : mockPad_(mockInt_(rnd, 1, 12)),
        def[0],
        withStreet ? 'RUA ' + mockPick_(rnd, ['A', 'B', 'C', 'D']) + '-' + mockPad_(mockInt_(rnd, 1, 12)) : ''
      ]);
    };

    // TOs em risco primeiro (as mais antigas), depois as demais, sempre misturando os tipos.
    const packedTypes = [];
    Object.keys(dest.tipos || {}).forEach(typeKey => {
      for (let i = 0; i < dest.tipos[typeKey]; i++) packedTypes.push(typeKey);
    });
    mockShuffle_(rnd, packedTypes).forEach(typeKey => addTo(typeKey, 'Packed'));
    Object.keys(dest.packing || {}).forEach(typeKey => {
      for (let i = 0; i < dest.packing[typeKey]; i++) addTo(typeKey, 'Packing');
    });
  });

  return {trips: trips, packed: packed, codes: codes};
}

// Gerador pseudoaleatório (mulberry32) com semente em texto: mesma semente, mesmos números.
function mockRandom_(seed) {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  state >>>= 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function mockInt_(rnd, min, max) {
  return min + Math.floor(rnd() * (max - min + 1));
}

function mockPick_(rnd, items) {
  return items[Math.floor(rnd() * items.length)];
}

function mockShuffle_(rnd, items) {
  const list = items.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function mockPad_(value) {
  return String(value).padStart(2, '0');
}

function mockClock_(date) {
  return mockPad_(date.getHours()) + ':' + mockPad_(date.getMinutes());
}

// Turno pelo horário do STD: T1 06h–14h, T2 14h–22h, T3 22h–06h.
function mockShift_(date) {
  const hour = date.getHours();
  return hour >= 6 && hour < 14 ? 'T1' : hour >= 14 && hour < 22 ? 'T2' : 'T3';
}

// ==========================================
// REGRA DE NEGÓCIO (igual à versão em produção)
// ==========================================
function buildDashboardFromTables_(tripValues, packedValues, historyValues, codeValues, sourceName) {
  if (!tripValues || tripValues.length < 2) {
    throw new Error('A aba db_all não possui viagens para processar.');
  }
  if (!packedValues || packedValues.length < 2) {
    throw new Error('A aba tos_packed não possui registros para processar.');
  }

  const diagnostics = {
    tripRowsRead: Math.max(0, tripValues.length - 1),
    packedRowsRead: Math.max(0, packedValues.length - 1),
    validTrips: 0,
    duplicateTripsIgnored: 0,
    activeTrips: 0,
    closedTripsIgnored: 0,
    tripsWithoutStd: 0,
    tripsWithoutDestinationName: 0,
    packedStatusIgnored: 0,
    packedWithoutCompleteTime: 0,
    packedWithoutReceiverName: 0,
    packedAllocatedTos: 0,
    packedNotAllocatedTos: 0,
    packedWithIslandTos: 0,
    packedWithoutIslandTos: 0,
    packingWithoutReceiverName: 0,
    validPackingTos: 0,
    duplicateTosIgnored: 0,
    validPackedTos: 0
  };

  const codeMap = buildStationCodeMap_(codeValues);
  const trips = parseTrips_(tripValues, codeMap, diagnostics);
  const toStock = parsePacked_(packedValues, codeMap, diagnostics);
  const result = buildDestinationMonitors_(trips, toStock.packed, toStock.packing, diagnostics);

  return {
    version: LEFTOVER_CONFIG.CACHE_VERSION,
    generatedAt: new Date().toISOString(),
    source: sourceName || 'Google Sheets',
    cacheHit: false,
    leadTimeHours: LEFTOVER_CONFIG.LEAD_TIME_HOURS,
    planningHorizonHours: LEFTOVER_CONFIG.PLANNING_HORIZON_HOURS,
    monitors: result.monitors,
    unscheduled: result.unscheduled,
    summary: result.summary,
    filters: result.filters,
    diagnostics: diagnostics
  };
}

function buildStationCodeMap_(codeValues) {
  const map = Object.create(null);
  if (!codeValues || codeValues.length < 2) return map;
  const headers = codeValues[0] || [];
  const nameIdx = findHeader_(headers, ['station_name', 'nome_estacao', 'estacao']);
  const codeIdx = findHeader_(headers, ['station_code', 'codigo_estacao', 'codigo']);
  if (nameIdx < 0 || codeIdx < 0) return map;

  for (let i = 1; i < codeValues.length; i++) {
    const row = codeValues[i] || [];
    const name = validCalculatedText_(valueAt_(row, nameIdx));
    const code = normalizeStationCode_(valueAt_(row, codeIdx));
    if (name && code) {
      map[normalizeLookupName_(name)] = code;
      map[normalizeLookupName_(code)] = code;
      map[normalizeStationCode_(code)] = code;
    }
  }
  return map;
}

function parseTrips_(values, codeMap, diagnostics) {
  const headers = values[0] || [];
  const index = {
    trip: requireHeader_(headers, ['Trip', 'LH Trip Number'], 'db_all.Trip'),
    std: requireHeader_(headers, ['STD'], 'db_all.STD'),
    destinationName: requireHeader_(headers, ['Dest', 'Destino Viagem'], 'db_all.Dest'),
    destinationCode: findHeader_(headers, ['destino', 'station_code', 'COL_AK']),
    minimumAdo: requireHeader_(headers, ['Minimo ado', 'Mínimo ADO'], 'db_all.Minimo ado'),
    status: findHeader_(headers, ['Sts', 'Status']),
    shift: findHeader_(headers, ['Trn', 'Turno']),
    vehicle: findHeader_(headers, ['Veh', 'Vehicle']),
    plate: findHeader_(headers, ['Plt', 'Vehicle Plate Number']),
    sta: findHeader_(headers, ['STA']),
    ata: findHeader_(headers, ['ATA']),
    atd: findHeader_(headers, ['ATD']),
    eta: findHeader_(headers, ['ETA']),
    etd: findHeader_(headers, ['ETD']),
    dock: findHeader_(headers, ['Dock', 'Outbound Dock']),
    loadingTime: findHeader_(headers, ['LoadT', 'Loading Time']),
    unloaded: findHeader_(headers, ['Unl', 'Inbound']),
    loaded: findHeader_(headers, ['Ld', 'Outbound']),
    driver: findHeader_(headers, ['Dr', 'Driver']),
    secondDriver: findHeader_(headers, ['Dr2', 'Second Driver']),
    source: findHeader_(headers, ['Src', 'Trip Source']),
    classification: findHeader_(headers, ['Cls', 'Trip Classification']),
    agency: findHeader_(headers, ['Ag', 'Agency']),
    updateTime: findHeader_(headers, ['Upd', 'Time Update']),
    operator: findHeader_(headers, ['Op', 'Operator']),
    assignTime: findHeader_(headers, ['Asg', 'Assign Time']),
    pendingInboundTo: findHeader_(headers, ['Inb', 'Pending Inbound TO']),
    pendingInboundOrder: findHeader_(headers, ['OInb', 'Pending Inbound Order']),
    pendingPackType: findHeader_(headers, ['Pck', 'Pending Inbound TO Pack Type']),
    orderPacked: findHeader_(headers, ['OPck', 'Order packed']),
    toPacked: findHeader_(headers, ['TPck', 'TO Packed']),
    toLoaded: findHeader_(headers, ['TLd', 'TO Loaded']),
    orderLoaded: findHeader_(headers, ['OLd', 'Order Loaded']),
    mtbLoaded: findHeader_(headers, ['MTB', 'MTB Loaded']),
    addingQueueTime: findHeader_(headers, ['AddQ', 'Adding Into Queue Time']),
    unloadedTime: findHeader_(headers, ['UnloadedTime']),
    baseStation: findHeader_(headers, ['Estacao_Base'])
  };

  const byTrip = new Map();
  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    const row = values[rowIndex] || [];
    const tripNumber = cleanText_(valueAt_(row, index.trip));
    if (!tripNumber) continue;

    const std = parseDateTime_(valueAt_(row, index.std));
    if (!std) {
      diagnostics.tripsWithoutStd++;
      continue;
    }

    const destinationName = validCalculatedText_(valueAt_(row, index.destinationName));
    const rawDestCode = normalizeStationCode_(valueAt_(row, index.destinationCode));
    const mappedCode = (codeMap && (codeMap[normalizeLookupName_(destinationName)] || codeMap[normalizeLookupName_(rawDestCode)])) || rawDestCode || '';
    const destinationCode = mappedCode || destinationName;
    const destinationKey = normalizeLookupName_(destinationCode);
    if (!destinationKey) {
      diagnostics.tripsWithoutDestinationName++;
      continue;
    }

    const actualDeparture = parseDateTime_(valueAt_(row, index.atd));
    const status = cleanText_(valueAt_(row, index.status)) || 'Não informado';
    const ont = cleanText_(valueAt_(row, findHeader_(headers, ['Ont', 'Ontime Status', 'Ontime'])));
    const closed = Boolean(actualDeparture) || isClosedStatus_(status) || /partida/i.test(ont) || /departed/i.test(ont) || /despachado/i.test(ont) || /expedido/i.test(ont);
    const trip = {
      tripNumber: tripNumber,
      destinationKey: destinationKey,
      destinationCode: destinationCode || destinationName,
      destinationName: destinationName,
      minimumAdo: validCalculatedText_(valueAt_(row, index.minimumAdo)) || 'Não informado',
      status: status,
      shift: cleanText_(valueAt_(row, index.shift)) || 'Sem turno',
      vehicle: cleanText_(valueAt_(row, index.vehicle)) || 'Não informado',
      plate: cleanText_(valueAt_(row, index.plate)) || 'Não informada',
      stdMs: std.getTime(),
      staMs: dateMs_(valueAt_(row, index.sta)),
      ataMs: dateMs_(valueAt_(row, index.ata)),
      atdMs: actualDeparture ? actualDeparture.getTime() : null,
      etaMs: dateMs_(valueAt_(row, index.eta)),
      etdMs: dateMs_(valueAt_(row, index.etd)),
      loadingTimeMs: dateMs_(valueAt_(row, index.loadingTime)),
      updateTimeMs: dateMs_(valueAt_(row, index.updateTime)),
      assignTimeMs: dateMs_(valueAt_(row, index.assignTime)),
      addingQueueTimeMs: dateMs_(valueAt_(row, index.addingQueueTime)),
      unloadedTimeMs: dateMs_(valueAt_(row, index.unloadedTime)),
      dock: cleanText_(valueAt_(row, index.dock)) || 'Não informada',
      driver: cleanText_(valueAt_(row, index.driver)) || 'Não informado',
      secondDriver: cleanText_(valueAt_(row, index.secondDriver)) || '',
      source: cleanText_(valueAt_(row, index.source)) || 'Não informada',
      classification: cleanText_(valueAt_(row, index.classification)) || 'Não informada',
      agency: cleanText_(valueAt_(row, index.agency)) || 'Não informada',
      operator: cleanText_(valueAt_(row, index.operator)) || 'Não informado',
      baseStation: cleanText_(valueAt_(row, index.baseStation)) || 'Não informada',
      pendingInboundTo: number_(valueAt_(row, index.pendingInboundTo)),
      pendingInboundOrder: number_(valueAt_(row, index.pendingInboundOrder)),
      pendingPackType: cleanText_(valueAt_(row, index.pendingPackType)) || 'Não informado',
      orderPacked: number_(valueAt_(row, index.orderPacked)),
      toPacked: number_(valueAt_(row, index.toPacked)),
      toLoaded: number_(valueAt_(row, index.toLoaded)),
      orderLoaded: number_(valueAt_(row, index.orderLoaded)),
      mtbLoaded: number_(valueAt_(row, index.mtbLoaded)),
      inbound: number_(valueAt_(row, index.unloaded)),
      outbound: number_(valueAt_(row, index.loaded)),
      closed: closed,
      sourceRow: rowIndex + 1
    };
    const tripKey = normalizeLookupName_(tripNumber);
    const existing = byTrip.get(tripKey);
    if (existing) {
      diagnostics.duplicateTripsIgnored++;
      if (tripFreshness_(existing) > tripFreshness_(trip)) continue;
    }
    byTrip.set(tripKey, trip);
  }
  const trips = Array.from(byTrip.values());
  diagnostics.validTrips = trips.length;
  diagnostics.closedTripsIgnored = trips.filter(trip => trip.closed).length;
  return trips;
}

function parsePacked_(values, codeMap, diagnostics) {
  const headers = values[0] || [];
  const index = {
    toNumber: requireHeader_(headers, ['TO Number'], 'tos_packed.TO Number'),
    status: requireHeader_(headers, ['TO Status'], 'tos_packed.TO Status'),
    destinationCode: findHeader_(headers, ['station_code', 'destino']),
    destinationName: requireHeader_(headers, ['Receiver Name'], 'tos_packed.Receiver Name'),
    stationType: findHeader_(headers, ['Receiver Station Type']),
    orders: requireHeader_(headers, ['TO Order Quantity'], 'tos_packed.TO Order Quantity'),
    operator: findHeader_(headers, ['Operator']),
    createTime: findHeader_(headers, ['Create Time']),
    completeTime: requireHeader_(headers, ['Complete Time'], 'tos_packed.Complete Time'),
    journeyType: findHeader_(headers, ['Journey Type']),
    stagingArea: findHeader_(headers, ['Staging Area ID']),
    packingMethod: findHeader_(headers, ['Packing Method']),
    conveyorName: requireHeader_(headers, ['esteira_nome'], 'tos_packed.esteira_nome'),
    island: requireHeader_(headers, ['ilha'], 'tos_packed.ilha'),
    packName: requireHeader_(headers, ['Pack_Name', 'pack_name'], 'tos_packed.Pack_Name'),
    street: findHeader_(headers, ['Rua'])
  };

  const byTo = new Map();
  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    const row = values[rowIndex] || [];
    const toNumber = cleanText_(valueAt_(row, index.toNumber));
    if (!toNumber) continue;

    const status = cleanText_(valueAt_(row, index.status));
    const statusKey = normalizeLookupName_(status);
    if (statusKey !== 'packed' && statusKey !== 'packing') {
      diagnostics.packedStatusIgnored++;
      continue;
    }

    const completeTime = parseDateTime_(valueAt_(row, index.completeTime));
    if (statusKey === 'packed' && !completeTime) {
      diagnostics.packedWithoutCompleteTime++;
      continue;
    }

    const destinationName = validCalculatedText_(valueAt_(row, index.destinationName));
    const rawDestCode = normalizeStationCode_(valueAt_(row, index.destinationCode));
    const mappedCode = (codeMap && (codeMap[normalizeLookupName_(destinationName)] || codeMap[normalizeLookupName_(rawDestCode)])) || rawDestCode || '';
    const destinationCode = mappedCode || destinationName;
    const destinationKey = normalizeLookupName_(destinationCode);
    if (!destinationKey) {
      if (statusKey === 'packed') diagnostics.packedWithoutReceiverName++;
      else diagnostics.packingWithoutReceiverName++;
      continue;
    }

    const calculatedIsland = validCalculatedText_(valueAt_(row, index.island));
    const island = calculatedIsland || 'Não informada';
    const item = {
      toNumber: toNumber,
      statusKey: statusKey,
      destinationKey: destinationKey,
      destinationCode: destinationCode || destinationName,
      destinationName: destinationName,
      stationType: cleanText_(valueAt_(row, index.stationType)) || 'Não informado',
      orders: Math.max(0, number_(valueAt_(row, index.orders))),
      operator: cleanText_(valueAt_(row, index.operator)) || 'Não informado',
      createMs: dateMs_(valueAt_(row, index.createTime)),
      completeMs: completeTime ? completeTime.getTime() : null,
      journeyType: cleanText_(valueAt_(row, index.journeyType)) || 'Não informado',
      stagingArea: cleanText_(valueAt_(row, index.stagingArea)) || 'Não informada',
      packingMethod: cleanText_(valueAt_(row, index.packingMethod)) || 'Não informado',
      conveyorName: validCalculatedText_(valueAt_(row, index.conveyorName)) || 'Não informada',
      island: island,
      hasIsland: Boolean(calculatedIsland),
      isAllocated: normalizeLookupName_(island) === 'alocado',
      packName: normalizePackName_(valueAt_(row, index.packName)),
      street: cleanText_(valueAt_(row, index.street)) || 'Não informada',
      sourceRow: rowIndex + 1
    };
    item.referenceMs = item.completeMs || item.createMs || 0;

    const existing = byTo.get(toNumber);
    if (existing) {
      diagnostics.duplicateTosIgnored++;
      if (toRecordPriority_(existing) > toRecordPriority_(item)) continue;
    }
    byTo.set(toNumber, item);
  }

  const packed = [];
  const packing = [];
  byTo.forEach(item => {
    if (item.statusKey === 'packing') {
      packing.push(item);
      return;
    }
    packed.push(item);
    if (item.isAllocated) diagnostics.packedAllocatedTos++;
    else diagnostics.packedNotAllocatedTos++;
    if (item.hasIsland) diagnostics.packedWithIslandTos++;
    else diagnostics.packedWithoutIslandTos++;
  });
  diagnostics.validPackedTos = packed.length;
  diagnostics.validPackingTos = packing.length;
  return {packed: packed, packing: packing};
}

function buildDestinationMonitors_(trips, packed, packing, diagnostics) {
  const activeTrips = trips.filter(trip => !trip.closed);
  diagnostics.validTrips = trips.length;
  diagnostics.activeTrips = activeTrips.length;

  const tripsByDestination = groupBy_(trips, trip => trip.destinationKey);
  const packedByDestination = groupBy_(packed, item => item.destinationKey);
  const packingByDestination = groupBy_(packing, item => item.destinationKey);
  const monitors = [];
  const nowMs = Date.now();

  const allDestinations = uniqueText_(Object.keys(tripsByDestination).concat(Object.keys(packedByDestination)));

  allDestinations.sort(localeSort_).forEach(destinationKey => {
    const destinationTrips = (tripsByDestination[destinationKey] || []).slice().sort((a, b) => a.stdMs - b.stdMs || a.tripNumber.localeCompare(b.tripNumber));
    const packedItems = (packedByDestination[destinationKey] || []).slice().sort((a, b) => a.completeMs - b.completeMs || a.toNumber.localeCompare(b.toNumber));
    const packingItems = (packingByDestination[destinationKey] || []).slice().sort((a, b) => a.referenceMs - b.referenceMs || a.toNumber.localeCompare(b.toNumber));

    const destinationName = destinationTrips.find(trip => trip.destinationName)?.destinationName || packedItems[0]?.destinationName || destinationKey;
    const destinationCode = destinationTrips.find(trip => trip.destinationCode)?.destinationCode || packedItems.find(item => item.destinationCode)?.destinationCode || destinationName;
    const minimumAdo = uniqueText_(destinationTrips.map(trip => trip.minimumAdo).filter(value => normalizeLookupName_(value) !== 'nao informado')).join(' • ') || 'Não informado';

    // 1. Verificar se há sobras de viagens anteriores que já passaram do horário ou fecharam hoje
    const passedTrips = destinationTrips.filter(t => t.stdMs <= nowMs || t.closed).sort((a, b) => b.stdMs - a.stdMs);
    const mostRecentPassedTrip = passedTrips.length > 0 ? passedTrips[0] : null;
    const passedCutoffMs = mostRecentPassedTrip ? (mostRecentPassedTrip.stdMs - LEFTOVER_CONFIG.LEAD_TIME_HOURS * 3600000) : null;

    // Itens que já perderam uma viagem passada hoje (leftover confirmado)
    const overdueItems = passedCutoffMs != null
      ? packedItems.filter(item => item.completeMs <= passedCutoffMs)
      : [];

    // 2. Próximos CPTs abertos (stdMs > nowMs e não fechados)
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
      const packedOrders = sumBy_(packedItems, item => item.orders);
      const packedTos = packedItems.length;
      const riskOrders = sumBy_(riskItems, item => item.orders);
      const riskTos = riskItems.length;
      const loadedOrders = sumBy_(nextTrips, trip => trip.orderLoaded);
      const loadedTos = sumBy_(nextTrips, trip => trip.toLoaded);

      let riskSeverity = 'ok';
      if (riskOrders > 0) {
        if (nowMs >= nextStdMs || (!isCutoffReached && overdueItems.length > 0)) {
          riskSeverity = 'overdue';
        } else if (isCutoffReached) {
          riskSeverity = 'critical';
        }
      }
      const palletPlanning = buildPalletPlanning_(packedItems, packingItems, destinationTrips, nowMs);

      monitors.push({
        id: destinationKey,
        destinationCode: destinationCode,
        destinationName: destinationName,
        minimumAdo: minimumAdo,
        nextStd: isoOrNull_(nextStdMs),
        cutoff: isoOrNull_(cutoffMs),
        minutesToCpt: Math.round((nextStdMs - nowMs) / 60000),
        nextTripCount: nextTrips.length,
        activeTripCount: destinationTrips.length,
        status: resolveOperationalStatus_(nextTrips.map(trip => trip.status)),
        statuses: uniqueText_(nextTrips.map(trip => trip.status)),
        shifts: uniqueText_(nextTrips.map(trip => trip.shift)),
        vehicles: uniqueText_(nextTrips.map(trip => trip.vehicle)),
        plates: uniqueText_(nextTrips.map(trip => trip.plate)),
        packedOrders: packedOrders,
        packedTos: packedTos,
        loadedOrders: loadedOrders,
        loadedTos: loadedTos,
        riskOrders: riskOrders,
        riskTos: riskTos,
        riskRate: packedOrders ? (riskOrders / packedOrders) * 100 : 0,
        riskSeverity: riskSeverity,
        palletPlanning: palletPlanning,
        latestPackedAt: packedItems.length ? isoOrNull_(Math.max.apply(null, packedItems.map(item => item.completeMs))) : null,
        packTypes: buildPackTypeSummary_(packedItems, riskItems),
        riskDetails: riskItems.slice(0, LEFTOVER_CONFIG.MAX_DETAIL_TOS).map(serializePackedItem_),
        trips: destinationTrips.map(serializeTrip_),
        nextTripNumbers: nextTrips.map(trip => trip.tripNumber),
        nextDocks: uniqueText_(nextTrips.map(trip => trip.dock)),
        nextAgencies: uniqueText_(nextTrips.map(trip => trip.agency))
      });
    }
  });

  monitors.sort((a, b) => Date.parse(a.nextStd) - Date.parse(b.nextStd) || b.riskOrders - a.riskOrders || localeSort_(a.destinationName, b.destinationName));

  const unscheduled = [];
  Object.keys(packedByDestination).sort(localeSort_).forEach(destinationKey => {
    const hasUpcoming = (tripsByDestination[destinationKey] || []).some(t => t.stdMs > nowMs && !t.closed);
    if (hasUpcoming) return;
    const items = packedByDestination[destinationKey].slice().sort((a, b) => a.completeMs - b.completeMs || a.toNumber.localeCompare(b.toNumber));
    const destinationName = items[0]?.destinationName || destinationKey;
    const destinationCode = items.find(item => item.destinationCode)?.destinationCode || destinationName;
    unscheduled.push({
      destinationCode: destinationCode,
      destinationName: destinationName,
      packedOrders: sumBy_(items, item => item.orders),
      packedTos: items.length,
      oldestPackedAt: items.length ? isoOrNull_(items[0].completeMs) : null,
      latestPackedAt: items.length ? isoOrNull_(items[items.length - 1].completeMs) : null,
      packTypes: buildPackTypeSummary_(items, []).map(function (type) {
        return {name: type.name, orders: type.orders, tos: type.tos};
      }),
      details: items.slice(0, LEFTOVER_CONFIG.MAX_DETAIL_TOS).map(serializePackedItem_)
    });
  });
  unscheduled.sort((a, b) => b.packedOrders - a.packedOrders || localeSort_(a.destinationName, b.destinationName));

  const summary = {
    monitoredDestinations: monitors.length,
    activeTrips: activeTrips.length,
    packedOrders: sumBy_(monitors, item => item.packedOrders),
    packedTos: sumBy_(monitors, item => item.packedTos),
    loadedOrders: sumBy_(monitors, item => item.loadedOrders),
    loadedTos: sumBy_(monitors, item => item.loadedTos),
    riskOrders: sumBy_(monitors, item => item.riskOrders),
    riskTos: sumBy_(monitors, item => item.riskTos),
    destinationsAtRisk: monitors.filter(item => item.riskOrders > 0).length,
    stageOutPalletPositions: sumBy_(monitors, item => item.palletPlanning.packed.total),
    packingPalletPositions: sumBy_(monitors, item => item.palletPlanning.packing.total),
    projectedPalletPositions: sumBy_(monitors, item => item.palletPlanning.projected.total),
    scheduledPalletCapacity: sumBy_(monitors, item => item.palletPlanning.scheduledCapacity),
    destinationsRequestingCapacity: monitors.filter(item => item.palletPlanning.recommendation.code === 'request').length,
    destinationsReviewingCancellation: monitors.filter(item => item.palletPlanning.recommendation.code === 'cancel').length,
    unscheduledOrders: sumBy_(unscheduled, item => item.packedOrders),
    unscheduledTos: sumBy_(unscheduled, item => item.packedTos),
    unscheduledDestinations: unscheduled.length
  };

  const filters = {
    statuses: uniqueText_(monitors.reduce((all, item) => all.concat(item.statuses), [])).sort(localeSort_),
    destinations: monitors.map(item => ({code: item.destinationCode, name: item.destinationName})).sort((a, b) => localeSort_(a.code, b.code)),
    shifts: uniqueText_(monitors.reduce((all, item) => all.concat(item.shifts), [])).sort(localeSort_),
    vehicles: uniqueText_(monitors.reduce((all, item) => all.concat(item.vehicles), [])).sort(localeSort_)
  };

  return {monitors: monitors, unscheduled: unscheduled, summary: summary, filters: filters};
}

function tripFreshness_(trip) {
  return trip.updateTimeMs || trip.sourceRow || 0;
}

function toRecordPriority_(item) {
  const statusRank = item.statusKey === 'packed' ? 1 : 0;
  return statusRank * 100000000000000 + Math.max(0, Number(item.referenceMs) || 0) + (Number(item.sourceRow) || 0) / 1000000;
}

function buildPalletPlanning_(packedItems, packingItems, destinationTrips, nowMs) {
  const horizonEndMs = nowMs + LEFTOVER_CONFIG.PLANNING_HORIZON_HOURS * 60 * 60 * 1000;
  const packedPositions = buildPalletPositionSummary_(packedItems);
  const packingPositions = buildPalletPositionSummary_(packingItems);
  const projectedPositions = combinePalletPositionSummaries_(packedPositions, packingPositions);
  const planningTrips = destinationTrips
    .filter(trip => trip.stdMs >= nowMs && trip.stdMs <= horizonEndMs)
    .sort((a, b) => a.stdMs - b.stdMs || localeSort_(a.tripNumber, b.tripNumber));
  const vehicles = planningTrips.map(serializePlanningVehicle_);
  const knownCapacity = sumBy_(vehicles, vehicle => vehicle.capacity);
  const unknownVehicles = vehicles.filter(vehicle => !vehicle.capacityKnown);
  const recommendation = buildVehicleRecommendation_(projectedPositions.total, vehicles, knownCapacity, unknownVehicles);

  return {
    horizonHours: LEFTOVER_CONFIG.PLANNING_HORIZON_HOURS,
    horizonStart: isoOrNull_(nowMs),
    horizonEnd: isoOrNull_(horizonEndMs),
    packed: packedPositions,
    packing: packingPositions,
    projected: projectedPositions,
    scheduledVehicleCount: vehicles.length,
    scheduledCapacity: knownCapacity,
    capacityKnown: unknownVehicles.length === 0,
    unknownVehicleCount: unknownVehicles.length,
    unknownVehicleNames: uniqueText_(unknownVehicles.map(vehicle => vehicle.vehicle)),
    occupancyRate: knownCapacity ? projectedPositions.total / knownCapacity * 100 : 0,
    balance: knownCapacity - projectedPositions.total,
    vehicles: vehicles,
    recommendation: recommendation
  };
}

function buildPalletPositionSummary_(items) {
  const names = ['Pallet', 'Scuttle', 'Volumoso'];
  const totals = {Pallet: 0, Scuttle: 0, Volumoso: 0};
  items.forEach(item => {
    if (Object.prototype.hasOwnProperty.call(totals, item.packName)) totals[item.packName]++;
  });
  return {
    total: names.reduce((total, name) => total + totals[name], 0),
    types: names.map(name => ({name: name, positions: totals[name]}))
  };
}

function combinePalletPositionSummaries_(current, pipeline) {
  const pipelineByName = {};
  pipeline.types.forEach(type => { pipelineByName[type.name] = type.positions; });
  const types = current.types.map(type => ({
    name: type.name,
    positions: type.positions + (pipelineByName[type.name] || 0)
  }));
  return {
    total: current.total + pipeline.total,
    types: types
  };
}

function serializePlanningVehicle_(trip) {
  const capacityInfo = vehicleCapacityInfo_(trip.vehicle);
  return {
    tripNumber: trip.tripNumber,
    std: isoOrNull_(trip.stdMs),
    vehicle: trip.vehicle,
    vehicleType: capacityInfo.type,
    capacity: capacityInfo.capacity,
    capacityKnown: capacityInfo.known,
    status: trip.status,
    cancelable: isTripCancelableForPlanning_(trip)
  };
}

function vehicleCapacityInfo_(vehicle) {
  const original = cleanText_(vehicle) || 'Não informado';
  const normalized = normalizeLookupName_(original);
  let type = '';
  if (/(^|[^0-9])3\s*\/\s*4([^0-9]|$)/.test(normalized) || normalized.indexOf('tres quartos') >= 0) type = '3/4';
  else if (normalized.indexOf('carreta') >= 0) type = 'CARRETA';
  else if (normalized.indexOf('truck') >= 0) type = 'TRUCK';
  else if (normalized.indexOf('toco') >= 0) type = 'TOCO';
  else if (/(^|\s)hr($|\s)/.test(normalized)) type = 'HR';

  const definition = LEFTOVER_CONFIG.VEHICLE_CAPACITIES.find(item => item.type === type);
  return definition
    ? {type: definition.type, capacity: definition.capacity, known: true}
    : {type: original, capacity: 0, known: false};
}

function isTripCancelableForPlanning_(trip) {
  if (trip.ataMs || trip.loadingTimeMs) return false;
  const status = normalizeLookupName_(trip.status);
  return !/(loading|carregando|arrived|chegou|chegada|doca|dock)/.test(status);
}

function buildVehicleRecommendation_(projectedPositions, vehicles, knownCapacity, unknownVehicles) {
  if (unknownVehicles.length) {
    return {
      code: 'unknown',
      tone: 'neutral',
      label: 'CAPACIDADE NÃO VALIDADA',
      detail: 'Existe veículo sem capacidade reconhecida. Revise o tipo antes de solicitar ou cancelar.',
      gap: Math.max(0, projectedPositions - knownCapacity),
      capacityAfter: knownCapacity,
      cancelTripNumbers: [],
      suggestedVehicles: []
    };
  }

  if (projectedPositions > knownCapacity) {
    const gap = projectedPositions - knownCapacity;
    return {
      code: 'request',
      tone: 'danger',
      label: 'SOLICITAR CAPACIDADE ADICIONAL',
      detail: 'Faltam ' + gap + ' posições para atender a projeção de Packed + Packing.',
      gap: gap,
      capacityAfter: knownCapacity,
      cancelTripNumbers: [],
      suggestedVehicles: suggestVehicleMix_(gap)
    };
  }

  const cancellationPlan = findCancellationPlan_(vehicles, projectedPositions);
  if (cancellationPlan.cancelled.length) {
    return {
      code: 'cancel',
      tone: 'warning',
      label: 'AVALIAR CANCELAMENTO',
      detail: cancellationPlan.cancelled.length + ' viagem(ns) podem ser retiradas mantendo capacidade para a projeção.',
      gap: 0,
      capacityAfter: cancellationPlan.capacityAfter,
      cancelTripNumbers: cancellationPlan.cancelled.map(vehicle => vehicle.tripNumber),
      suggestedVehicles: []
    };
  }

  const resize = findResizeSuggestion_(vehicles, projectedPositions);
  if (resize) {
    return {
      code: 'resize',
      tone: 'warning',
      label: 'AVALIAR REDIMENSIONAMENTO',
      detail: 'A projeção cabe em ' + resize.type + ' (' + resize.capacity + ' posições).',
      gap: 0,
      capacityAfter: resize.capacity,
      cancelTripNumbers: [],
      suggestedVehicles: [{type: resize.type, capacity: resize.capacity, count: 1}]
    };
  }

  return {
    code: projectedPositions ? 'adequate' : 'no-demand',
    tone: 'success',
    label: projectedPositions ? 'CAPACIDADE ADEQUADA' : 'SEM DEMANDA DE POSIÇÃO',
    detail: projectedPositions ? 'A capacidade programada atende à projeção das próximas 12 horas.' : 'Não há Pallet, Scuttle ou Volumoso em Packed ou Packing.',
    gap: 0,
    capacityAfter: knownCapacity,
    cancelTripNumbers: [],
    suggestedVehicles: []
  };
}

function findCancellationPlan_(vehicles, demand) {
  const fixed = vehicles.filter(vehicle => !vehicle.cancelable);
  const candidates = vehicles.filter(vehicle => vehicle.cancelable);
  const fixedCapacity = sumBy_(fixed, vehicle => vehicle.capacity);
  const requiredFromCandidates = Math.max(0, demand - fixedCapacity);
  let states = new Map();
  states.set(0, []);

  candidates.forEach((vehicle, index) => {
    const next = new Map(states);
    states.forEach((kept, capacity) => {
      const newCapacity = capacity + vehicle.capacity;
      const option = kept.concat(index);
      const existing = next.get(newCapacity);
      if (!existing || option.length < existing.length) next.set(newCapacity, option);
    });
    states = next;
  });

  let bestCapacity = null;
  let bestKept = [];
  states.forEach((kept, capacity) => {
    if (capacity < requiredFromCandidates) return;
    if (bestCapacity == null || capacity < bestCapacity || (capacity === bestCapacity && kept.length < bestKept.length)) {
      bestCapacity = capacity;
      bestKept = kept;
    }
  });
  const keptSet = new Set(bestKept);
  const cancelled = candidates.filter((vehicle, index) => !keptSet.has(index));
  return {
    cancelled: cancelled,
    capacityAfter: fixedCapacity + (bestCapacity == null ? sumBy_(candidates, vehicle => vehicle.capacity) : bestCapacity)
  };
}

function findResizeSuggestion_(vehicles, demand) {
  if (demand <= 0 || vehicles.length !== 1 || !vehicles[0].cancelable || !vehicles[0].capacityKnown) return null;
  return LEFTOVER_CONFIG.VEHICLE_CAPACITIES
    .filter(item => item.capacity >= demand && item.capacity < vehicles[0].capacity)
    .sort((a, b) => a.capacity - b.capacity)[0] || null;
}

function suggestVehicleMix_(gap) {
  if (gap <= 0) return [];
  const definitions = LEFTOVER_CONFIG.VEHICLE_CAPACITIES;
  const maxCapacity = Math.max.apply(null, definitions.map(item => item.capacity));
  const vehicleCount = Math.ceil(gap / maxCapacity);
  let states = new Map();
  states.set(0, []);
  for (let index = 0; index < vehicleCount; index++) {
    const next = new Map();
    states.forEach((mix, capacity) => {
      definitions.forEach(definition => {
        const newCapacity = capacity + definition.capacity;
        if (!next.has(newCapacity)) next.set(newCapacity, mix.concat(definition));
      });
    });
    states = next;
  }
  let bestCapacity = null;
  let bestMix = [];
  states.forEach((mix, capacity) => {
    if (capacity >= gap && (bestCapacity == null || capacity < bestCapacity)) {
      bestCapacity = capacity;
      bestMix = mix;
    }
  });
  const grouped = {};
  bestMix.forEach(item => {
    if (!grouped[item.type]) grouped[item.type] = {type: item.type, capacity: item.capacity, count: 0};
    grouped[item.type].count++;
  });
  return Object.keys(grouped).map(type => grouped[type]);
}

function buildPackTypeSummary_(items, riskItems) {
  const order = ['Saca', 'Saca Sorter', 'Pallet', 'Scuttle', 'Volumoso', 'Outros'];
  const riskSet = new Set(riskItems.map(item => item.toNumber));
  const groups = {};
  order.forEach(name => {
    groups[name] = {
      name: name,
      orders: 0,
      tos: 0,
      riskOrders: 0,
      riskTos: 0,
      locationTotals: {},
      riskLocationTotals: {}
    };
  });
  items.forEach(item => {
    const name = groups[item.packName] ? item.packName : 'Outros';
    groups[name].orders += item.orders;
    groups[name].tos++;
    addLocationTotal_(groups[name].locationTotals, packedLocationName_(item), item);
    if (riskSet.has(item.toNumber)) {
      groups[name].riskOrders += item.orders;
      groups[name].riskTos++;
      addLocationTotal_(groups[name].riskLocationTotals, packedLocationName_(item), item);
    }
  });
  return order.map(name => {
    const group = groups[name];
    return {
      name: group.name,
      orders: group.orders,
      tos: group.tos,
      riskOrders: group.riskOrders,
      riskTos: group.riskTos,
      locations: locationTotalsToArray_(group.locationTotals),
      riskLocations: locationTotalsToArray_(group.riskLocationTotals)
    };
  });
}

function packedLocationName_(item) {
  // Hierarquia 1: Se na coluna Rua temos dados, exibe a Rua
  const street = validLocationPart_(item && item.street);
  if (street) {
    return street;
  }

  // Hierarquia 2: Se não tem Rua, exibe esteira_nome + ilha
  const conveyor = validLocationPart_(item && item.conveyorName);
  const island = validLocationPart_(item && item.island);
  const islandFormatted = island
    ? (normalizeLookupName_(island).startsWith('ilha') ? island : 'Ilha ' + island)
    : '';

  if (conveyor && islandFormatted) {
    return conveyor + ' - ' + islandFormatted;
  }
  if (conveyor) {
    return conveyor;
  }
  if (islandFormatted) {
    return islandFormatted;
  }

  // Fallback: Staging Area ID (ex: OBS-06UZ)
  const staging = validLocationPart_(item && item.stagingArea);
  if (staging) {
    return staging;
  }

  return 'Sem localização';
}

function validLocationPart_(value) {
  const text = cleanText_(value);
  const normalized = normalizeLookupName_(text);
  if (
    !text ||
    normalized === 'nao informada' ||
    normalized === 'nao informado' ||
    normalized === 'sem rua' ||
    normalized === 'sem ilha' ||
    normalized === 'sem esteira' ||
    normalized === '-' ||
    normalized === '--' ||
    normalized === 'n/a' ||
    normalized === '#n/a' ||
    normalized === 'null' ||
    normalized === 'undefined'
  ) {
    return '';
  }
  return text;
}

function addLocationTotal_(totals, locationName, item) {
  const name = cleanText_(locationName) || 'Sem localização';
  const key = normalizeLookupName_(name) || 'sem localizacao';
  if (!totals[key]) totals[key] = {name: name, orders: 0, tos: 0, toNumbers: []};
  totals[key].orders += Math.max(0, number_(item && item.orders));
  totals[key].tos++;
  const toNumber = cleanText_(item && item.toNumber);
  if (toNumber) totals[key].toNumbers.push(toNumber);
}

function locationTotalsToArray_(totals) {
  return Object.keys(totals)
    .map(key => ({
      name: totals[key].name,
      orders: totals[key].orders,
      tos: totals[key].tos,
      toNumbers: totals[key].toNumbers.slice().sort(localeSort_)
    }))
    .sort((a, b) => b.orders - a.orders || localeSort_(a.name, b.name));
}

function serializePackedItem_(item) {
  return {
    toNumber: item.toNumber,
    orders: item.orders,
    packName: item.packName,
    completeTime: isoOrNull_(item.completeMs),
    createTime: isoOrNull_(item.createMs),
    operator: item.operator,
    stagingArea: item.stagingArea,
    conveyorName: item.conveyorName,
    island: item.island,
    hasIsland: item.hasIsland,
    isAllocated: item.isAllocated,
    street: item.street,
    locationName: packedLocationName_(item),
    packingMethod: item.packingMethod,
    journeyType: item.journeyType,
    stationType: item.stationType
  };
}

function serializeTrip_(trip) {
  return {
    tripNumber: trip.tripNumber,
    status: trip.status,
    shift: trip.shift,
    vehicle: trip.vehicle,
    plate: trip.plate,
    sta: isoOrNull_(trip.staMs),
    std: isoOrNull_(trip.stdMs),
    ata: isoOrNull_(trip.ataMs),
    atd: isoOrNull_(trip.atdMs),
    eta: isoOrNull_(trip.etaMs),
    etd: isoOrNull_(trip.etdMs),
    loadingTime: isoOrNull_(trip.loadingTimeMs),
    updateTime: isoOrNull_(trip.updateTimeMs),
    assignTime: isoOrNull_(trip.assignTimeMs),
    addingQueueTime: isoOrNull_(trip.addingQueueTimeMs),
    unloadedTime: isoOrNull_(trip.unloadedTimeMs),
    dock: trip.dock,
    driver: trip.driver,
    secondDriver: trip.secondDriver,
    source: trip.source,
    classification: trip.classification,
    agency: trip.agency,
    operator: trip.operator,
    baseStation: trip.baseStation,
    pendingInboundTo: trip.pendingInboundTo,
    pendingInboundOrder: trip.pendingInboundOrder,
    pendingPackType: trip.pendingPackType,
    orderPacked: trip.orderPacked,
    toPacked: trip.toPacked,
    toLoaded: trip.toLoaded,
    orderLoaded: trip.orderLoaded,
    mtbLoaded: trip.mtbLoaded,
    inbound: trip.inbound,
    outbound: trip.outbound,
    minimumAdo: trip.minimumAdo
  };
}

// ==========================================
// CACHE E UTILITÁRIOS
// ==========================================
function readDashboardCache_(cacheKey) {
  try {
    const cache = CacheService.getScriptCache();
    const metadataText = cache.get(cacheKey + ':meta');
    if (!metadataText) return null;
    const metadata = JSON.parse(metadataText);
    const chunkCount = Number(metadata.chunkCount);
    if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > LEFTOVER_CONFIG.MAX_CACHE_CHUNKS) return null;
    const keys = [];
    for (let index = 0; index < chunkCount; index++) keys.push(cacheKey + ':chunk:' + index);
    const chunks = cache.getAll(keys);
    if (keys.some(key => typeof chunks[key] !== 'string')) return null;
    const payload = JSON.parse(keys.map(key => chunks[key]).join(''));
    payload.cacheHit = true;
    return payload;
  } catch (error) {
    console.warn('Cache indisponível para leitura: ' + error.message);
    return null;
  }
}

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
}

function requireHeader_(headers, aliases, label) {
  const index = findHeader_(headers, aliases);
  if (index < 0) throw new Error('Cabeçalho obrigatório ausente: ' + label);
  return index;
}

function findHeader_(headers, aliases) {
  const canonicalAliases = aliases.map(canonicalHeader_);
  for (let index = 0; index < headers.length; index++) {
    if (canonicalAliases.indexOf(canonicalHeader_(headers[index])) >= 0) return index;
  }
  return -1;
}

function canonicalHeader_(value) {
  return normalizeLookupName_(value).replace(/[^a-z0-9]/g, '');
}

function normalizeLookupName_(value) {
  return cleanText_(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeStationCode_(value) {
  const text = cleanText_(value);
  if (!text || /^#(?:n\/a|name\?|ref!|value!)$/i.test(text)) return '';
  return text.replace(/^905\s+/i, '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function normalizePackName_(value) {
  const normalized = normalizeLookupName_(value);
  if (!normalized || normalized === 'nao informado' || normalized === 'n/a') return 'Outros';
  if (normalized.indexOf('sorter') >= 0) return 'Saca Sorter';
  if (normalized.indexOf('saca') >= 0) return 'Saca';
  if (normalized.indexOf('pallet') >= 0) return 'Pallet';
  if (normalized.indexOf('scuttle') >= 0) return 'Scuttle';
  if (normalized.indexOf('volum') >= 0) return 'Volumoso';
  return 'Outros';
}

function validCalculatedText_(value) {
  const text = cleanText_(value);
  return /^#(?:n\/a|name\?|ref!|value!)$/i.test(text) ? '' : text;
}

function parseDateTime_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) return new Date(value.getTime());
  if (typeof value === 'number' && Number.isFinite(value) && value > 20000 && value < 80000) {
    return new Date(Math.round((value - 25569) * 86400000));
  }
  const text = cleanText_(value);
  if (!text || text === '905') return null;
  if (/^\d{5}(?:[.,]\d+)?$/.test(text)) {
    const serial = number_(text);
    if (serial > 20000 && serial < 80000) return new Date(Math.round((serial - 25569) * 86400000));
  }
  let match = text.match(/^(\d{4})[-\/]?(\d{2})[-\/]?(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (match) return validLocalDate_(Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4] || 0), Number(match[5] || 0), Number(match[6] || 0));
  match = text.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (match) return validLocalDate_(Number(match[3]), Number(match[2]), Number(match[1]), Number(match[4] || 0), Number(match[5] || 0), Number(match[6] || 0));
  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function validLocalDate_(year, month, day, hour, minute, second) {
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, second);
  if (isNaN(date.getTime())) return null;
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getSeconds() !== second
  ) return null;
  return date;
}

function dateMs_(value) {
  const date = parseDateTime_(value);
  return date ? date.getTime() : null;
}

function isoOrNull_(value) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const date = new Date(Number(value));
  return isNaN(date.getTime()) ? null : date.toISOString();
}

function cleanText_(value) {
  if (value == null) return '';
  return String(value).trim();
}

function number_(value) {
  if (value == null || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  let text = String(value).trim().replace(/\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(text)) text = text.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(text)) text = text.replace(',', '.');
  const result = Number(text);
  return Number.isFinite(result) ? result : 0;
}

function valueAt_(row, index) {
  return index >= 0 ? row[index] : null;
}

function isClosedStatus_(status) {
  const normalized = normalizeLookupName_(status);
  return LEFTOVER_CONFIG.CLOSED_STATUS_TERMS.some(term => normalized.indexOf(term) >= 0);
}

function resolveOperationalStatus_(statuses) {
  const values = uniqueText_(statuses);
  const priorities = [
    {test: /loading|carregando/i, label: 'Loading'},
    {test: /arrived|chegou|chegada/i, label: 'Arrived'},
    {test: /assigned|designad|aguard/i, label: 'Assigned'}
  ];
  for (let index = 0; index < priorities.length; index++) {
    if (values.some(value => priorities[index].test.test(value))) return priorities[index].label;
  }
  return values[0] || 'Não informado';
}

function groupBy_(items, keyFn) {
  return items.reduce((groups, item) => {
    const key = keyFn(item);
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
    return groups;
  }, Object.create(null));
}

function sumBy_(items, valueFn) {
  return items.reduce((total, item) => total + number_(valueFn(item)), 0);
}

function uniqueText_(values) {
  return Array.from(new Set(values.map(cleanText_).filter(Boolean)));
}

function localeSort_(a, b) {
  return String(a).localeCompare(String(b), 'pt-BR', {numeric: true, sensitivity: 'base'});
}
