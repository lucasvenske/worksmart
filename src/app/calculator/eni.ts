import { TaxRules, existenceAllowance, incomeTax, specificDeduction } from '../tax-rules';

// ── ENI / trabalhador independente, regime simplificado de IRS ────
export type EniActivity = 'professional' | 'other';
/** Ano de atividade: 1.º, 2.º, ou 3.º e seguintes. */
export type EniActivityYear = 1 | 2 | 3;

interface EniActivityRules {
  /** Art. 31.º, n.º 1, alíneas b) e c) CIRS */
  coefficient: number;
  /** Art. 168.º, n.os 1 e 4 do Código Contributivo */
  ssRate: number;
  /** Art. 70.º, n.º 2 CIRS: só abrange as atividades da tabela do art. 151.º */
  existenceMinimum: boolean;
}

export const ENI_ACTIVITIES: Record<EniActivity, EniActivityRules> = {
  professional: { coefficient: 0.75, ssRate: 0.214, existenceMinimum: true },
  other: { coefficient: 0.35, ssRate: 0.252, existenceMinimum: false },
};

/** Art. 28.º, n.º 2 CIRS */
export const SIMPLIFIED_REGIME_LIMIT = 200_000;

/** Art. 31.º, n.º 10 CIRS: redução do coeficiente nos dois primeiros anos */
const COEFFICIENT_FACTOR: Record<EniActivityYear, number> = { 1: 0.5, 2: 0.75, 3: 1 };

const SS_RELEVANT_INCOME = 0.7; // Art. 162.º, n.º 1, a) do Código Contributivo
const SS_MIN_MONTHLY = 20; // Art. 163.º, n.º 2
const SS_MAX_IAS = 12; // Art. 163.º, n.º 5
const SS_DEDUCTIBLE_ABOVE = 0.1; // Art. 31.º, n.º 2 CIRS
const REQUIRED_EXPENSES = 0.15; // Art. 31.º, n.º 13 CIRS

export interface EniResult {
  annualRevenue: number;
  /** Coeficiente aplicado, já com a redução dos primeiros anos */
  coefficient: number;
  ssRate: number;
  annualSS: number;
  /** Acréscimo por despesas justificadas abaixo de 15% dos rendimentos */
  unjustifiedExpenses: number;
  /** Rendimento líquido da categoria B, antes do mínimo de existência */
  annualTaxable: number;
  annualIRS: number;
  annualNet: number;
}

function monthlySS(rules: TaxRules, avgRevenue: number, rate: number): number {
  const base = Math.min(avgRevenue * SS_RELEVANT_INCOME, SS_MAX_IAS * rules.ias);
  return Math.max(SS_MIN_MONTHLY, base * rate);
}

export function calcEni(
  rules: TaxRules,
  monthlyRevenue: number,
  annualExpenses: number,
  hasVacationMonth: boolean,
  activity: EniActivity,
  activityYear: EniActivityYear,
): EniResult {
  const { coefficient: baseCoefficient, ssRate, existenceMinimum } = ENI_ACTIVITIES[activity];
  const coefficient = baseCoefficient * COEFFICIENT_FACTOR[activityYear];
  const annualRevenue = monthlyRevenue * (hasVacationMonth ? 11 : 12);

  // A base da SS é a média de cada trimestre: o mês sem faturação só reduz o seu.
  // No primeiro enquadramento não há contribuições durante 12 meses (Art. 145.º).
  const annualSS =
    activityYear === 1
      ? 0
      : 9 * monthlySS(rules, monthlyRevenue, ssRate) +
        3 * monthlySS(rules, hasVacationMonth ? (monthlyRevenue * 2) / 3 : monthlyRevenue, ssRate);

  const netIncome = annualRevenue * coefficient;
  const ssDeduction = Math.min(
    netIncome,
    Math.max(0, annualSS - annualRevenue * SS_DEDUCTIBLE_ABOVE),
  );
  const unjustifiedExpenses = Math.max(
    0,
    annualRevenue * REQUIRED_EXPENSES -
      Math.max(specificDeduction(rules), annualSS - ssDeduction) -
      annualExpenses,
  );
  const annualTaxable = netIncome - ssDeduction + unjustifiedExpenses;

  const allowance = existenceMinimum
    ? existenceAllowance(rules, annualRevenue, annualRevenue - netIncome + ssDeduction, 0)
    : 0;
  const annualIRS = incomeTax(rules, Math.max(0, annualTaxable - allowance));

  return {
    annualRevenue,
    coefficient,
    ssRate,
    annualSS,
    unjustifiedExpenses,
    annualTaxable,
    annualIRS,
    annualNet: annualRevenue - annualExpenses - annualSS - annualIRS,
  };
}
