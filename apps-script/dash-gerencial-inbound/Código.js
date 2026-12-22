/**
 * Dash Gerencial Inbound · Web App (Google Apps Script, V8)
 *
 * Réplica de portfólio da página "Dash Gerencial" do Painel do Líder Inbound.
 * As três funções chamadas pela tela (getDashGerencial, getBacklogStageIn e
 * getCapacidadePacking) devolvem o mesmo formato do app original, mas os dados são
 * 100% sintéticos: gerados de forma determinística por dia operacional, sem ler
 * planilha nenhuma. Origens, transportadoras, LTs e placas são fictícios.
 *
 * O mesmo arquivo roda no navegador na demonstração do portfólio (gerar-demo.mjs):
 * por isso só doGet e o cache usam serviços do Apps Script, e o cache é opcional.
 */

const DG = {
  META_AWT_H: 4,                 // meta de AWT (fila + doca), em horas
  META_FILA_MS: 3 * 3600000,     // fila acima de 3h é estouro
  ETA_JANELA_MIN: 20,            // chegada a até ±20 min do ETA = no prazo
  INICIO_DIA_H: 6,               // dia operacional das 06h às 06h
  MAX_DIAS: 93,                  // limite de dias por leitura
  HISTORICO_DIAS: 120,           // fotos do stage-in existem só nos últimos 120 dias
  ALERTA_BASE_H: 3,              // base mais velha que isso gera o alerta na tela
  CACHE_CAP_S: 300,              // capacidade de packing fica 5 min em cache, como no original
  ORIGENS: [
    ['SOC-01', 15], ['SOC-02', 13], ['SOC-03', 11], ['SOC-04', 10], ['SOC-05', 9],
    ['SOC-06', 8], ['SOC-07', 7], ['SOC-08', 6], ['SOC-T01', 7], ['SOC-T02', 5]
  ],
  // Origens de transbordo: o filtro "Ocultar transbordo" tira estas viagens dos indicadores.
  ORIGENS_TRANSBORDO: ['SOC-T01', 'SOC-T02'],
  TRANSPORTADORAS: [
    ['Transportadora Alfa', 22], ['Transportadora Beta', 18], ['Transportadora Gama', 15],
    ['Transportadora Delta', 13], ['Transportadora Sigma', 10], ['Transportadora Ômega', 8],
    ['Frota própria', 14]
  ],
  // Veículo: [nome, peso, pacotes mínimos, pacotes máximos]
  VEICULOS: [['Carreta', 40, 1800, 3400], ['Bitrem', 10, 2800, 4200], ['Truck', 25, 900, 1900], ['Toco', 15, 500, 1100], ['Van', 10, 150, 450]],
  // Meta de doca por volume (faixas fictícias da demonstração): até N pacotes = M minutos.
  META_DOCA: [[1000, 45], [2500, 75], [Infinity, 105]],
  MOTIVOS_FILA: ['Docas ocupadas com carga anterior', 'Chegadas concentradas no turno', 'Equipe de descarga reduzida', 'Prioridade para carga de corte'],
  MOTIVOS_DOCA: ['Carga mista sem separação', 'Volume acima do programado', 'Equipamento indisponível', 'Unitizador sem etiqueta'],
  // Capacidade de packing por hora (pacotes), por turno; hora de intervalo cai para 55%.
  CAPACIDADE: { T1: 4600, T2: 5000, T3: 4400 },
  HORAS_INTERVALO: [11, 18, 2]
};

// ==========================================
// WEB APP
// ==========================================
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Dash Gerencial Inbound · Demonstração')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ==========================================
// FUNÇÕES CHAMADAS PELA TELA (google.script.run)
// Cada uma devolve t = [início, fim] da execução, que a tela usa para medir a espera.
// ==========================================

/** Viagens do período: programadas, extras, descarregadas e pendentes. */
function getDashGerencial(dtInicioStr, dtFimStr) {
  const t0 = Date.now();
  let res;
  try {
    res = dgDash_(String(dtInicioStr || ''), String(dtFimStr || ''), Date.now());
  } catch (e) {
    res = { erro: 'Não consegui montar o Dash (' + (e && e.message ? e.message : e) + ').', rows: [] };
  }
  res.t = [t0, Date.now()];
  return res;
}

/** Foto do stage-in no começo de cada hora: backlog total e composição. */
function getBacklogStageIn(dtInicioStr, dtFimStr) {
  const t0 = Date.now();
  let res;
  try {
    res = dgFotosStageIn_(String(dtInicioStr || ''), String(dtFimStr || ''), Date.now());
  } catch (e) {
    res = { erro: 'Não consegui ler o histórico do stage-in (' + (e && e.message ? e.message : e) + ')', fotos: [], primeira: null };
  }
  res.t = [t0, Date.now()];
  return res;
}

// Chamada à parte: se a capacidade falhar, o gráfico de backlog aparece do mesmo jeito
// (só sem a linha de capacidade).
function getCapacidadePacking(dtInicioStr, dtFimStr) {
  const t0 = Date.now();
  let res;
  try {
    res = dgCapacidadeCache_(String(dtInicioStr || ''), String(dtFimStr || ''));
  } catch (e) {
    res = { cap: [], erro: 'Não consegui ler a capacidade de packing (' + (e && e.message ? e.message : e) + ')' };
  }
  res.t = [t0, Date.now()];
  return res;
}

// ==========================================
// VIAGENS
// ==========================================
function dgDash_(ini, fim, agora) {
  const erro = dgValidaPeriodo_(ini, fim);
  if (erro) return { erro: erro, rows: [] };

  // Uma viagem programada para o dia vizinho pode descarregar dentro do período (e vice-versa):
  // gera um dia antes e um depois e filtra pelo dia operacional OU pelo dia planejado.
  const noPeriodo = d => !!d && d >= ini && d <= fim;
  const rows = [];
  dgDias_(dgSomaDias_(ini, -1), dgSomaDias_(fim, 1)).forEach(dia => {
    dgViagensDoDia_(dia, agora).forEach(r => {
      if (noPeriodo(r.opDia) || noPeriodo(r.planDia)) rows.push(r);
    });
  });

  const baseTs = Math.floor(agora / 900000) * 900000; // a base "atualiza" a cada 15 min
  return {
    erro: null,
    rows: rows,
    metaAwtMs: DG.META_AWT_H * 3600000,
    metaFilaMs: DG.META_FILA_MS,
    geradoEm: dgFmtDH_(agora),
    base: { ts: baseTs, fmt: dgFmtDH_(baseTs), desatualizada: agora - baseTs > DG.ALERTA_BASE_H * 3600000, limiteHoras: DG.ALERTA_BASE_H }
  };
}

// Viagens planejadas para o dia operacional `dia`, com o status do momento `agora`:
// o que ainda não aconteceu fica sem horário (não chegou, em fila ou em doca).
function dgViagensDoDia_(dia, agora) {
  const rnd = dgAleatorio_(dgSemente_('viagens|' + dia));
  const dow = dgDeIso_(dia).getDay();
  const fator = dow === 0 ? 0.7 : dow === 6 ? 0.85 : 1;
  const nProg = Math.round((46 + rnd() * 10) * fator);
  const nExtra = Math.round((6 + rnd() * 6) * fator);
  const rows = [];

  for (let k = 0; k < nProg + nExtra; k++) {
    const tipo = k < nProg ? 'Programada' : 'Extra';
    const orig = dgSorteia_(DG.ORIGENS, rnd);
    const transp = dgSorteia_(DG.TRANSPORTADORAS, rnd);
    const veicIdx = dgSorteiaIdx_(DG.VEICULOS, rnd);
    const veic = DG.VEICULOS[veicIdx];

    // ETA planejado: 40% no T1, 35% no T2 e 25% no T3 (minutos desde as 06h).
    const onda = rnd();
    const etaMin = onda < 0.4 ? rnd() * 480 : onda < 0.75 ? 480 + rnd() * 480 : 960 + rnd() * 480;
    const etaPlan = dgTsOp_(dia, Math.round(etaMin / 5) * 5);

    // Chegada: 64% na janela de ±20 min, 14% adiantada e 22% atrasada; 3% das programadas não vêm.
    const p = rnd();
    const desvioMin = p < 0.64 ? -20 + rnd() * 40 : p < 0.78 ? -(21 + rnd() * 70) : 21 + rnd() * 220;
    const naoVem = tipo === 'Programada' && rnd() < 0.03;
    let cheg = naoVem ? null : etaPlan + Math.round(desvioMin) * 60000;

    // Fila: 8% passam de 3h (estouro).
    const filaMin = rnd() < 0.08 ? 181 + rnd() * 120 : 15 + rnd() * 135;
    let dock = cheg ? cheg + Math.round(filaMin) * 60000 : null;

    // Pacotes e composição por unitizador.
    const pac = Math.round(veic[2] + rnd() * (veic[3] - veic[2]));
    const comPallet = veic[0] !== 'Van' && veic[0] !== 'Toco';
    const sSaca = 0.45 + rnd() * 0.2, sScut = 0.15 + rnd() * 0.15, sPallet = comPallet ? 0.05 + rnd() * 0.15 : 0;
    const pacSaca = Math.round(pac * sSaca), pacScut = Math.round(pac * sScut), pacPallet = Math.round(pac * sPallet);
    const pacOutros = Math.max(0, pac - pacSaca - pacScut - pacPallet);
    const toSaca = Math.round(pacSaca / (28 + rnd() * 12)), toScut = Math.round(pacScut / (9 + rnd() * 5));
    const toTot = toSaca + toScut + Math.round((pacPallet + pacOutros) / 60);

    // Doca: meta pelo volume; 10% passam da meta (estouro).
    const metaDocaMs = DG.META_DOCA.find(f => pac <= f[0])[1] * 60000;
    const docaMsPrev = Math.round(metaDocaMs * (rnd() < 0.1 ? 1.05 + rnd() * 0.55 : 0.55 + rnd() * 0.45) / 60000) * 60000;
    let fimTs = dock ? dock + docaMsPrev : null;

    const motFilaSorteio = rnd(), motDocaSorteio = rnd();
    const lt = 'LTS' + dia.slice(2).replace(/-/g, '') + String(k + 1).padStart(3, '0');
    const placa = 'SIM' + Math.floor(rnd() * 10) + 'ABCDEFGHJK'.charAt(Math.floor(rnd() * 10)) + String(Math.floor(rnd() * 100)).padStart(2, '0');

    // Status no momento da leitura.
    if (cheg && cheg > agora) { cheg = null; dock = null; fimTs = null; }
    if (dock && dock > agora) { dock = null; fimTs = null; }
    if (fimTs && fimTs > agora) fimTs = null;
    if (tipo === 'Extra' && !cheg) continue; // extra só existe depois que o carro chega
    const status = fimTs ? 'Descarregada' : dock ? 'Em doca' : cheg ? 'Em fila' : 'Não chegou';

    // Turno e dia operacional saem do que aconteceu no piso, não da programação: a viagem
    // conta no turno em que descarregou. Sem fim: início da doca; ainda na fila: chegada.
    // Só a que não chegou fica no planejado. A programação vale para aderência e ETA.
    const turnoPlan = dgTurnoDaHora_(new Date(etaPlan).getHours());
    const refTs = fimTs || dock || cheg;
    const opDia = refTs ? dgDiaOperacional_(refTs) : dia;

    // Pontualidade: mesma janela da base (±20 min do ETA = no prazo).
    let stEta = '';
    if (cheg) {
      const difMin = (cheg - etaPlan) / 60000;
      stEta = difMin < -DG.ETA_JANELA_MIN ? 'EARLY' : difMin > DG.ETA_JANELA_MIN ? 'DELAY' : 'ON TIME';
    }

    const filaMs = cheg && dock ? dock - cheg : null;
    const docaMs = fimTs ? docaMsPrev : 0;
    const estFila = status === 'Descarregada' && filaMs > DG.META_FILA_MS;
    const estDoca = status === 'Descarregada' && docaMs > metaDocaMs;

    rows.push({
      lt: lt,
      orig: orig,
      transp: transp,
      placa: placa,
      veic: veic[0],
      tipo: tipo,
      solic: tipo === 'Programada' ? 'PLANEJAMENTO' : 'SOLICITACAO_EXTRA',
      transb: DG.ORIGENS_TRANSBORDO.indexOf(orig) >= 0,
      opDia: opDia,
      planDia: dia,
      turno: refTs ? dgTurnoDaHora_(new Date(refTs).getHours()) : turnoPlan,
      turnoPlan: turnoPlan,
      status: status,
      semFim: false,
      // Descarga terminada há menos de 30 min: o horário vem do log da fila até a base fechar a viagem.
      fimFila: !!fimTs && agora - fimTs < 1800000,
      etaPlan: etaPlan,
      cheg: cheg,
      dock: dock,
      fim: fimTs,
      stEta: stEta,
      filaMs: filaMs,
      docaMs: docaMs,
      metaDocaMs: metaDocaMs,
      pac: pac,
      pacSaca: pacSaca,
      pacScut: pacScut,
      pacPallet: pacPallet,
      pacOutros: pacOutros,
      toSaca: toSaca,
      toScut: toScut,
      toTot: toTot,
      // 75% dos estouros já têm justificativa; o resto aparece como pendente.
      motFila: estFila && motFilaSorteio < 0.75 ? DG.MOTIVOS_FILA[Math.floor(motFilaSorteio / 0.75 * DG.MOTIVOS_FILA.length)] : '',
      motDoca: estDoca && motDocaSorteio < 0.75 ? DG.MOTIVOS_DOCA[Math.floor(motDocaSorteio / 0.75 * DG.MOTIVOS_DOCA.length)] : ''
    });
  }
  return rows;
}

// ==========================================
// STAGE-IN (BACKLOG) E CAPACIDADE DE PACKING
// ==========================================

// Uma foto no começo de cada hora já passada. O backlog segue a conta do piso:
// backlog da próxima hora = backlog + recebido na hora − processado (até a capacidade).
function dgFotosStageIn_(ini, fim, agora) {
  const erro = dgValidaPeriodo_(ini, fim);
  if (erro) return { erro: erro, fotos: [], primeira: null };

  const primeiroDia = dgSomaDias_(dgDiaOperacional_(agora), -DG.HISTORICO_DIAS);
  const primeira = dgFmtData_(dgTsOp_(primeiroDia, 0)) + ' 06:00';
  const viagensCache = {};
  const viagens = dia => viagensCache[dia] || (viagensCache[dia] = dgViagensDoDia_(dia, agora));
  const fotos = [];

  dgDias_(ini, fim).forEach(dia => {
    if (dia < primeiroDia) return;
    const inicioDia = dgTsOp_(dia, 0);
    if (inicioDia > agora) return;

    // Recebido por hora do dia operacional (viagens planejadas no dia, na véspera ou no seguinte).
    const rec = new Array(24).fill(0), recTransb = new Array(24).fill(0);
    [dgSomaDias_(dia, -1), dia, dgSomaDias_(dia, 1)].forEach(d => viagens(d).forEach(r => {
      if (r.status !== 'Descarregada' || r.opDia !== dia) return;
      const i = (new Date(r.fim).getHours() - DG.INICIO_DIA_H + 24) % 24;
      rec[i] += r.pac;
      if (r.transb) recTransb[i] += r.pac;
    }));

    const rnd = dgAleatorio_(dgSemente_('stage|' + dia));
    const cap = dgCapacidadeDoDia_(dia);
    let backlog = Math.round(9000 + rnd() * 5000);
    let transb = Math.round(backlog * (0.06 + rnd() * 0.05));
    for (let i = 0; i < 24; i++) {
      const h = (i + DG.INICIO_DIA_H) % 24;
      if (inicioDia + i * 3600000 > agora) break;
      fotos.push(dgFoto_(dia, h, backlog, transb, rnd));
      const processado = Math.min(backlog + rec[i], Math.round(cap[i] * (0.88 + rnd() * 0.12)));
      const proxima = Math.max(300, backlog + rec[i] - processado);
      transb = Math.min(proxima, Math.max(0, Math.round(transb + recTransb[i] - processado * (transb / Math.max(1, backlog + rec[i])))));
      backlog = proxima;
    }
  });
  return { erro: null, fotos: fotos, primeira: primeira };
}

// Composição da foto: aging, cluster, unitizador e perfil (mesmos grupos do Mapa Stage-in).
function dgFoto_(dia, h, pac, transb, rnd) {
  return {
    d: dia, h: h,
    pac: pac, tos: Math.round(pac / 24), spp: Math.round(pac * 0.03), ruas: Math.min(120, Math.round(pac / 90)),
    cl: dgDivide_(pac, [0.18, 0.30, 0.24, 0.14, 0.06, 0.08], rnd),   // PP, P, M, G, Bulky, fora dos clusters
    un: dgDivide_(pac, [0.52, 0.24, 0.06, 0.12, 0.06], rnd),         // Saca, Scuttle, Volumoso, Pallet, Outros
    pf: dgDivide_(pac, [0.60, 0.30, 0.10], rnd),                     // P/M, G+, Outros
    fx: dgDivide_(pac, [0.42, 0.33, 0.13, 0.07, 0.035, 0.015], rnd), // 0-3h ... >72h
    transb: transb
  };
}

function dgCapacidadeCache_(ini, fim) {
  const chave = 'capPacking|' + ini + '|' + fim;
  const cache = typeof CacheService !== 'undefined' ? CacheService.getScriptCache() : null;
  if (cache) {
    const guardado = cache.get(chave);
    if (guardado) return JSON.parse(guardado);
  }
  const res = dgCapacidade_(ini, fim);
  if (cache) { try { cache.put(chave, JSON.stringify(res), DG.CACHE_CAP_S); } catch (e) { /* resposta grande demais: segue sem cache */ } }
  return res;
}

function dgCapacidade_(ini, fim) {
  const erro = dgValidaPeriodo_(ini, fim);
  if (erro) return { cap: [], erro: erro };
  const cap = [];
  dgDias_(ini, fim).forEach(dia => {
    dgCapacidadeDoDia_(dia).forEach((v, i) => cap.push({ d: dia, h: (i + DG.INICIO_DIA_H) % 24, v: v }));
  });
  return { cap: cap, erro: null };
}

// Plano de capacidade do dia: 24 valores, das 06h às 05h.
function dgCapacidadeDoDia_(dia) {
  const rnd = dgAleatorio_(dgSemente_('cap|' + dia));
  const dow = dgDeIso_(dia).getDay();
  const fatorDia = dow === 0 ? 0.75 : dow === 6 ? 0.9 : 1;
  return Array.from({ length: 24 }, (_, i) => {
    const h = (i + DG.INICIO_DIA_H) % 24;
    let v = DG.CAPACIDADE[dgTurnoDaHora_(h)] * fatorDia * (0.95 + rnd() * 0.1);
    if (DG.HORAS_INTERVALO.indexOf(h) >= 0) v *= 0.55;
    if (h === 6 || h === 14 || h === 22) v *= 0.85; // troca de turno
    return Math.round(v / 50) * 50;
  });
}

// ==========================================
// UTILITÁRIOS
// ==========================================
function dgValidaPeriodo_(ini, fim) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ini) || !/^\d{4}-\d{2}-\d{2}$/.test(fim)) return 'Período inválido.';
  if (ini > fim) return 'A data inicial está depois da data final.';
  if (dgDias_(ini, fim).length > DG.MAX_DIAS) return 'Escolha um período de até ' + DG.MAX_DIAS + ' dias.';
  return '';
}

function dgTurnoDaHora_(h) { return h < 6 ? 'T3' : h < 14 ? 'T1' : h < 22 ? 'T2' : 'T3'; }

function dgIso_(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dgDeIso_(s) { const p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function dgSomaDias_(s, n) { const d = dgDeIso_(s); d.setDate(d.getDate() + n); return dgIso_(d); }
function dgDias_(ini, fim) {
  const dias = [];
  for (let d = dgDeIso_(ini), f = dgDeIso_(fim); d <= f && dias.length <= DG.MAX_DIAS + 2; d.setDate(d.getDate() + 1)) dias.push(dgIso_(d));
  return dias;
}
// Horário a partir das 06h do dia operacional.
function dgTsOp_(dia, minDesde6h) { const d = dgDeIso_(dia); d.setHours(DG.INICIO_DIA_H, 0, 0, 0); return d.getTime() + minDesde6h * 60000; }
// Hora antes das 06h pertence ao dia operacional anterior (12/11 05:00 = dia 11/11).
function dgDiaOperacional_(ts) { const d = new Date(ts); if (d.getHours() < DG.INICIO_DIA_H) d.setDate(d.getDate() - 1); return dgIso_(d); }
function dgFmtDH_(ts) { const d = new Date(ts); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function dgFmtData_(ts) { const d = new Date(ts); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); }

// Sorteio reproduzível: a mesma data gera sempre as mesmas viagens.
function dgSemente_(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function dgAleatorio_(semente) {
  let a = semente;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function dgSorteiaIdx_(lista, rnd) {
  const total = lista.reduce((s, x) => s + x[1], 0);
  let alvo = rnd() * total;
  for (let i = 0; i < lista.length; i++) { alvo -= lista[i][1]; if (alvo < 0) return i; }
  return lista.length - 1;
}
function dgSorteia_(lista, rnd) { return lista[dgSorteiaIdx_(lista, rnd)][0]; }

// Divide `total` em partes inteiras proporcionais aos pesos (com ruído de ±15%).
function dgDivide_(total, pesos, rnd) {
  const p = pesos.map(w => w * (0.85 + rnd() * 0.3));
  const soma = p.reduce((s, x) => s + x, 0);
  const partes = p.map(x => Math.floor(total * x / soma));
  let resto = total - partes.reduce((s, x) => s + x, 0);
  for (let i = 0; resto > 0; i = (i + 1) % partes.length, resto--) partes[i]++;
  return partes;
}
