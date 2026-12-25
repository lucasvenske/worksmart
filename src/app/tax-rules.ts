// Regras fiscais por ano. Para acrescentar um ano: incluir em TAX_YEARS, criar a entrada em
// TAX_RULES e o calendário correspondente em calendar-data.ts.

export const TAX_YEARS = [2026, 2027] as const;
export type TaxYear = (typeof TAX_YEARS)[number];

export interface TaxRules {
  year: TaxYear;
  /** Há valores à espera de publicação em Diário da República. */
  provisional: boolean;
  /** Diploma que fixa os escalões de IRS, para mostrar nas notas. */
  irsSource: string;
  /** Art. 68.º CIRS */
  irsBrackets: ReadonlyArray<{ limit: number; rate: number }>;
  /** Art. 68.º-A CIRS: início dos 2,5% (os 5% começam nos €250.000) */
  solidarityThreshold: number;
  /** Indexante dos Apoios Sociais, valor mensal */
  ias: number;
  /** Art. 70.º CIRS: valor de referência do mínimo de existência */
  existenceMinimum: number;
  /** Art. 87.º CIRC */
  ircRate: number;
  ircSmeRate: number;
  ircSmeLimit: number;
  /** Subsídio de alimentação isento, €/dia */
  mealLimitCash: number;
  mealLimitCard: number;
  /** Art. 53.º CIVA */
  vatExemptionLimit: number;
}

export const TAX_RULES: Record<TaxYear, TaxRules> = {
  2026: {
    year: 2026,
    provisional: false,
    irsSource: 'DL 212/2026',
    irsBrackets: [
      { limit: 8_342, rate: 0.122 },
      { limit: 12_587, rate: 0.152 },
      { limit: 17_838, rate: 0.207 },
      { limit: 23_089, rate: 0.236 },
      { limit: 29_397, rate: 0.306 },
      { limit: 43_090, rate: 0.346 },
      { limit: 46_566, rate: 0.431 },
      { limit: 86_634, rate: 0.446 },
      { limit: Infinity, rate: 0.48 },
    ],
    solidarityThreshold: 80_000,
    ias: 537.13,
    existenceMinimum: 12_880,
    ircRate: 0.19,
    ircSmeRate: 0.15,
    ircSmeLimit: 50_000,
    mealLimitCash: 6.15,
    mealLimitCard: 10.46,
    vatExemptionLimit: 15_000,
  },
  // Em 24/12/2026 só o IRC (Lei 64/2025) está publicado. Falta publicar o OE2027 (escalões,
  // solidariedade, mínimo de existência), a portaria do IAS e a do subsídio de refeição.
  2027: {
    year: 2027,
    provisional: true,
    irsSource: 'OE2027',
    irsBrackets: [
      { limit: 8_666, rate: 0.122 },
      { limit: 13_075, rate: 0.152 },
      { limit: 18_530, rate: 0.207 },
      { limit: 23_985, rate: 0.236 },
      { limit: 30_538, rate: 0.306 },
      { limit: 44_762, rate: 0.346 },
      { limit: 48_373, rate: 0.431 },
      { limit: 89_995, rate: 0.446 },
      { limit: Infinity, rate: 0.48 },
    ],
    solidarityThreshold: 89_995,
    ias: 555.39,
    existenceMinimum: 13_580,
    ircRate: 0.18,
    ircSmeRate: 0.15,
    ircSmeLimit: 50_000,
    mealLimitCash: 6.45,
    mealLimitCard: 10.97,
    vatExemptionLimit: 15_000,
  },
};

/** Ano corrente, limitado aos anos com regras definidas. */
export function currentTaxYear(now = new Date()): TaxYear {
  const year = now.getFullYear();
  const latest = TAX_YEARS[TAX_YEARS.length - 1];
  return TAX_YEARS.find((y) => y >= year) ?? latest;
}

// ── Parâmetros iguais em todos os anos definidos ──────────────────
export const IVA_RATE = 0.23;
export const DERRAMA_RATE = 0.015;          // Derrama municipal máxima
export const SS_EMPLOYEE_RATE = 0.11;
export const SS_EMPLOYER_RATE = 0.2375;
const TAX_CREDITS = 600;                    // Deduções à coleta (estimativa)
const GENERAL_EXPENSES_LIMIT = 250;         // Art. 78.º-B CIRS

/** Art. 25.º CIRS */
export function specificDeduction(rules: TaxRules): number {
  return 8.54 * rules.ias;
}

/** Gerente sem salário: contribuição total (34,75%) sobre a base mínima de 1 IAS. */
export function managerMinSS(rules: TaxRules): number {
  return Math.round(rules.ias * (SS_EMPLOYEE_RATE + SS_EMPLOYER_RATE) * 100) / 100;
}

export function mealLimit(rules: TaxRules, method: 'cash' | 'card'): number {
  return method === 'card' ? rules.mealLimitCard : rules.mealLimitCash;
}

// ── IRS ───────────────────────────────────────────────────────────
export function progressiveTax(rules: TaxRules, income: number): number {
  let tax = 0;
  let prev = 0;
  for (const { limit, rate } of rules.irsBrackets) {
    if (income <= prev) break;
    tax += (Math.min(income, limit) - prev) * rate;
    prev = limit;
  }
  return tax;
}

// Taxa adicional de solidariedade (Art. 68.º-A CIRS)
export function solidarityTax(rules: TaxRules, income: number): number {
  return (
    Math.max(0, Math.min(income, 250_000) - rules.solidarityThreshold) * 0.025 +
    Math.max(0, income - 250_000) * 0.05
  );
}

// Abatimento por mínimo de existência (Art. 70.º CIRS), um titular
export function existenceAllowance(
  rules: TaxRules,
  gross: number,
  specific: number,
  flatTaxed: number,
): number {
  if (gross > 2.2 * 14 * rules.ias || flatTaxed > 14 * rules.ias) return 0;
  const reference = rules.existenceMinimum;
  const { limit, rate } = rules.irsBrackets[0];
  const expenses = GENERAL_EXPENSES_LIMIT / rate;
  const upper = reference - expenses / 3.6 + limit / 3.6;
  let allowance: number;
  if (gross <= reference) {
    allowance = reference - specific - expenses;
  } else if (gross <= upper) {
    allowance = reference - 2.6 * (gross - reference) - specific - expenses;
  } else {
    allowance = upper - limit - 1.35 * (gross - upper) - specific;
  }
  return Math.min(Math.max(0, allowance), Math.max(0, gross - specific));
}

// Coleta sobre o rendimento coletável, com as deduções à coleta e a solidariedade
export function incomeTax(rules: TaxRules, income: number): number {
  return (
    Math.max(0, progressiveTax(rules, income) - TAX_CREDITS) + solidarityTax(rules, income)
  );
}

// `flatTaxed`: rendimentos tributados a taxa liberatória (ex.: dividendos não englobados)
export function annualIRS(
  rules: TaxRules,
  annualTaxable: number,
  ssAnnual: number,
  flatTaxed = 0,
): number {
  const specific = Math.max(ssAnnual, specificDeduction(rules));
  const allowance = existenceAllowance(rules, annualTaxable, specific, flatTaxed);
  return incomeTax(rules, Math.max(0, annualTaxable - specific - allowance));
}
