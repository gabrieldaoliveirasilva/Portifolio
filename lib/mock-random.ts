// Utilitários dos dados sintéticos das páginas do Gerencial.
// O gerador é determinístico: a mesma semente (por exemplo, a data) gera sempre
// os mesmos números. Assim a página não muda a cada recarga, mas muda de um dia
// para o outro.

export type MockRandom = {
  /** Número entre 0 (inclusive) e 1 (exclusive). */
  next: () => number;
  /** Número decimal entre min e max. */
  between: (min: number, max: number) => number;
  /** Inteiro entre min e max, ambos inclusive. */
  int: (min: number, max: number) => number;
  /** Retorna true com a probabilidade informada (0 a 1). */
  chance: (probability: number) => boolean;
  /** Item sorteado da lista. */
  pick: <T>(items: readonly T[]) => T;
  /** Índice sorteado de acordo com os pesos informados. */
  weightedIndex: (weights: readonly number[]) => number;
};

// FNV-1a de 32 bits: transforma o texto da semente em um número inicial.
function hashSeed(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createMockRandom(seed: string): MockRandom {
  // Mulberry32: pequeno, rápido e suficiente para dados de demonstração.
  let state = hashSeed(seed);
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min: number, max: number) => min + (max - min) * next();

  return {
    next,
    between,
    int: (min: number, max: number) => Math.floor(between(min, max + 1)),
    chance: (probability: number) => next() < probability,
    pick: <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    weightedIndex: (weights: readonly number[]) => {
      const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0);
      let target = next() * total;
      for (let index = 0; index < weights.length; index++) {
        target -= Math.max(0, weights[index]);
        if (target < 0) return index;
      }
      return weights.length - 1;
    }
  };
}

// Fator de carga por hora do dia (índice 0 = 0h ... 23 = 23h), usado nas metas de
// produção: subida no início de cada turno (6h, 14h e 22h), queda no intervalo de
// refeição (10h, 18h e 2h), leve queda na última hora e madrugada com menos volume.
export const MOCK_HOUR_LOAD: readonly number[] = [
  0.74, 0.76, 0.52, 0.74, 0.72, 0.66,
  0.82, 0.98, 1.06, 1.05, 0.68, 1.0, 1.02, 0.92,
  0.86, 1.0, 1.08, 1.06, 0.7, 1.02, 0.98, 0.9,
  0.62, 0.72
];

/** Converte minutos do dia em "HH:MM", voltando a 00:00 depois de 24h. */
export function mockClock(totalMinutes: number) {
  const minutes = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Posição da hora no dia operacional, que começa às 6h (6h = 0 ... 5h = 23). */
export function mockOperationalIndex(hour: number) {
  return (((hour - 6) % 24) + 24) % 24;
}

/** Hora atual (0 a 23) no fuso America/Sao_Paulo. */
export function mockSaoPauloHour() {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date())
  );
  return Number.isFinite(hour) ? hour % 24 : 0;
}

/** Dia da semana (0 = domingo) de uma data no formato AAAA-MM-DD. */
export function mockWeekday(dateKey: string) {
  return new Date(`${dateKey}T12:00:00Z`).getUTCDay();
}
