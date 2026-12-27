import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { SeoService } from '../seo.service';
import { LeadFormComponent } from '../lead-form/lead-form.component';
import {
  DERRAMA_RATE,
  IVA_RATE,
  SS_EMPLOYEE_RATE,
  SS_EMPLOYER_RATE,
  TAX_RULES,
  TAX_YEARS,
  TaxRules,
  TaxYear,
  annualIRS,
  currentTaxYear,
  managerMinSS,
  mealLimit,
  specificDeduction,
} from '../tax-rules';
import {
  ENI_ACTIVITIES,
  EniActivity,
  EniActivityYear,
  EniResult,
  SIMPLIFIED_REGIME_LIMIT,
  calcEni,
} from './eni';

// ── Employment ────────────────────────────────────────────────────
export interface AllowanceInput {
  id: string;
  name: string;
  monthly: number;
  exempt: boolean;
}

export interface MonthBreakdown {
  base: number;
  sub13: number;
  sub14: number;
  mealGross: number;
  mealExempt: number;
  mealTaxable: number;
  allowancesExempt: number;
  allowancesTaxable: number;
  gross: number;
  taxable: number;
  exempt: number;
  ssEmployee: number;
  irs: number;
  net: number;
  isVacation: boolean;
}

interface EmploymentResult {
  monthly: MonthBreakdown[];
  annualBase: number;
  annual1314: number;
  annualMealExempt: number;
  annualMealTaxable: number;
  annualAllowancesExempt: number;
  annualAllowancesTaxable: number;
  annualGross: number;
  annualTaxable: number;
  annualExempt: number;
  annualSSEmployee: number;
  annualSSEmployer: number;
  annualIRS: number;
  annualNet: number;
  avgMonthlyNet: number;
  avgMonthlyEmployerCost: number;
}

function calcEmployment(
  rules: TaxRules,
  base: number,
  include1314: boolean,
  duodecimos: boolean,
  sub13Month: number,           // 1..12
  sub14Month: number,
  includeMeal: boolean,
  mealDaily: number,
  mealMethod: 'cash' | 'card',
  workingDays: number,
  allowances: AllowanceInput[],
  vacationMonth: number,        // 1..12
): EmploymentResult {
  const exemptLimit = mealLimit(rules, mealMethod);
  const mealDailyExempt = Math.min(mealDaily, exemptLimit);
  const mealDailyTaxable = Math.max(0, mealDaily - exemptLimit);

  // Annual aggregates
  const annualBase = base * 12;
  const annual1314 = include1314 ? 2 * base : 0;

  const mealActiveMonths = includeMeal ? 11 : 0;   // vacation month excluded
  const annualMealExempt = mealActiveMonths * workingDays * mealDailyExempt;
  const annualMealTaxable = mealActiveMonths * workingDays * mealDailyTaxable;

  let monthlyAllowancesExempt = 0;
  let monthlyAllowancesTaxable = 0;
  for (const a of allowances) {
    if (a.exempt) monthlyAllowancesExempt += a.monthly;
    else monthlyAllowancesTaxable += a.monthly;
  }
  const annualAllowancesExempt = monthlyAllowancesExempt * 12;
  const annualAllowancesTaxable = monthlyAllowancesTaxable * 12;

  const annualTaxable =
    annualBase + annual1314 + annualMealTaxable + annualAllowancesTaxable;
  const annualExempt = annualMealExempt + annualAllowancesExempt;
  const annualGross = annualTaxable + annualExempt;

  const annualSSEmployee = annualTaxable * SS_EMPLOYEE_RATE;
  const annualSSEmployer = annualTaxable * SS_EMPLOYER_RATE;
  const annualIrs = annualIRS(rules, annualTaxable, annualSSEmployee);
  const annualNet = annualGross - annualSSEmployee - annualIrs;

  // Monthly breakdown (index 0 = Jan … 11 = Dec)
  const monthly: MonthBreakdown[] = [];
  for (let m = 0; m < 12; m++) {
    const monthNum = m + 1;
    const isVacation = monthNum === vacationMonth;
    const mealActive = includeMeal && !isVacation;
    const mealGrossM = mealActive ? workingDays * mealDaily : 0;
    const mealExemptM = mealActive ? workingDays * mealDailyExempt : 0;
    const mealTaxableM = mealActive ? workingDays * mealDailyTaxable : 0;

    let sub13 = 0;
    let sub14 = 0;
    if (include1314) {
      if (duodecimos) {
        sub13 = base / 12;
        sub14 = base / 12;
      } else {
        if (monthNum === sub13Month) sub13 = base;
        if (monthNum === sub14Month) sub14 = base;
      }
    }

    const taxable =
      base + sub13 + sub14 + mealTaxableM + monthlyAllowancesTaxable;
    const exemptM = mealExemptM + monthlyAllowancesExempt;
    const grossM = taxable + exemptM;
    const ssEmployeeM = taxable * SS_EMPLOYEE_RATE;
    const irsM =
      annualTaxable > 0 ? annualIrs * (taxable / annualTaxable) : 0;
    const netM = grossM - ssEmployeeM - irsM;

    monthly.push({
      base,
      sub13,
      sub14,
      mealGross: mealGrossM,
      mealExempt: mealExemptM,
      mealTaxable: mealTaxableM,
      allowancesExempt: monthlyAllowancesExempt,
      allowancesTaxable: monthlyAllowancesTaxable,
      gross: grossM,
      taxable,
      exempt: exemptM,
      ssEmployee: ssEmployeeM,
      irs: irsM,
      net: netM,
      isVacation,
    });
  }

  return {
    monthly,
    annualBase,
    annual1314,
    annualMealExempt,
    annualMealTaxable,
    annualAllowancesExempt,
    annualAllowancesTaxable,
    annualGross,
    annualTaxable,
    annualExempt,
    annualSSEmployee,
    annualSSEmployer,
    annualIRS: annualIrs,
    annualNet,
    avgMonthlyNet: annualNet / 12,
    avgMonthlyEmployerCost: (annualGross + annualSSEmployer) / 12,
  };
}

// ── B2B ───────────────────────────────────────────────────────────
interface B2BResult {
  revenue: number;
  irc: number;
  ssEmployer: number;
  ssEmployee: number;
  accounting: number;
  otherExpenses: number;
  gerSalaryGross: number;
  gerSalaryNet: number;
  gerSalaryIRS: number;
  gerMealMonthly: number;    // company cost (paid to gerente)
  gerMealExempt: number;     // exempt portion (monthly)
  gerMealTaxable: number;    // taxable portion (monthly)
  companyProfit: number;
  irsDividends: number;
  dividendsNet: number;
  retainedMonthly: number;
  net: number;
  ivaMonthly: number;
  vacationMonth: number;        // 0 = none, 1..12
  imputedProfitNet: number;     // monthly avg under fiscal transparency
  fiscalTransparency: boolean;  // whether the FT regime is effectively applied
  annualTaxable: number;        // matéria coletável (for display)
  eni: EniResult | null;        // preenchido quando a forma jurídica é ENI
}

function calcB2B(
  rules: TaxRules,
  revenue: number,
  accounting: number,
  otherExp: number,
  payGerSalary: boolean,
  gerSalaryGross: number,
  ssMin: number,
  distributeDividends: boolean,
  include1314Ger: boolean,
  gerIncludeMeal: boolean,
  gerMealDaily: number,
  gerMealMethod: 'cash' | 'card',
  gerWorkingDays: number,
  b2bVacationMonth: number,     // 0 = none, 1..12
  fiscalTransparency: boolean,
): B2BResult {
  const ftActive = fiscalTransparency && payGerSalary;
  const vacationMonths = b2bVacationMonth >= 1 && b2bVacationMonth <= 12 ? 1 : 0;
  const activeMonths = 12 - vacationMonths;
  const annualRevenue = revenue * activeMonths;

  // Salary still paid 12 months — vacation is unbilled, not unpaid.
  const salaryMonths = include1314Ger ? 14 : 12;
  const gerSalaryAnnual = payGerSalary ? gerSalaryGross * salaryMonths : 0;
  const gerSalaryAvgMonthly = gerSalaryAnnual / 12;

  // Meal voucher: skip the vacation month, parallel to contract logic.
  const mealOn = payGerSalary && gerIncludeMeal;
  const exemptLimit = mealLimit(rules, gerMealMethod);
  const gerMealMonthlyGross = mealOn ? gerWorkingDays * gerMealDaily : 0;
  const gerMealMonthlyExempt = mealOn
    ? gerWorkingDays * Math.min(gerMealDaily, exemptLimit)
    : 0;
  const gerMealMonthlyTaxable = gerMealMonthlyGross - gerMealMonthlyExempt;
  const mealActiveMonths = activeMonths;
  const gerMealAnnualGross = gerMealMonthlyGross * mealActiveMonths;
  const gerMealAnnualTaxable = gerMealMonthlyTaxable * mealActiveMonths;

  // SS is applied to salary + taxable meal portion, with a floor of 1 IAS per month
  const ssBaseAnnual = payGerSalary
    ? Math.max(gerSalaryAnnual + gerMealAnnualTaxable, rules.ias * 12)
    : 0;
  const ssEmployeeAnnual = ssBaseAnnual * SS_EMPLOYEE_RATE;
  const ssEmployerAnnual = payGerSalary
    ? ssBaseAnnual * SS_EMPLOYER_RATE
    : ssMin * 12;

  const ssEmployee = ssEmployeeAnnual / 12;
  const ssEmployer = ssEmployerAnnual / 12;

  let annualTaxable: number;
  if (payGerSalary) {
    const annualDeductible =
      gerSalaryAnnual +
      ssEmployerAnnual +
      gerMealAnnualGross +
      (accounting + otherExp) * 12;
    annualTaxable = Math.max(0, annualRevenue - annualDeductible);
  } else {
    annualTaxable = annualRevenue * 0.75;
  }

  // Under transparência fiscal (Art. 6.º CIRC), IRC is not paid by the
  // company — the matéria coletável is imputed to the partners and taxed
  // at IRS instead.
  const annualIRC = ftActive
    ? 0
    : Math.min(rules.ircSmeLimit, annualTaxable) * rules.ircSmeRate +
      Math.max(0, annualTaxable - rules.ircSmeLimit) * rules.ircRate +
      annualTaxable * DERRAMA_RATE;
  const irc = annualIRC / 12;

  const avgMonthlyRevenue = annualRevenue / 12;
  const avgMonthlyMealGross = gerMealAnnualGross / 12;
  const companyProfit =
    avgMonthlyRevenue -
    gerSalaryAvgMonthly -
    ssEmployer -
    avgMonthlyMealGross -
    accounting -
    otherExp -
    irc;
  const netProfit = Math.max(0, companyProfit);
  const annualDividends = !ftActive && distributeDividends ? netProfit * 12 : 0;

  let gerSalaryNet = 0;
  let gerSalaryIRS = 0;
  let imputedProfitNet = 0;

  if (payGerSalary) {
    let gerIrsBase = gerSalaryAnnual + gerMealAnnualTaxable;
    if (ftActive) gerIrsBase += annualTaxable;
    const annualGerIRS = annualIRS(rules, gerIrsBase, ssEmployeeAnnual, annualDividends);
    gerSalaryIRS = annualGerIRS / 12;

    if (ftActive) {
      // Split IRS proportionally between salary base and imputed profit
      const salaryBase = gerSalaryAnnual + gerMealAnnualTaxable;
      const denom = Math.max(1, gerIrsBase);
      const irsOnSalary = annualGerIRS * (salaryBase / denom);
      const irsOnImputed = annualGerIRS - irsOnSalary;
      gerSalaryNet =
        (gerSalaryAnnual + gerMealAnnualGross - ssEmployeeAnnual - irsOnSalary) / 12;
      imputedProfitNet = (annualTaxable - irsOnImputed) / 12;
    } else {
      gerSalaryNet =
        (gerSalaryAnnual + gerMealAnnualGross - ssEmployeeAnnual - annualGerIRS) / 12;
    }
  }

  let irsDividends = 0;
  let dividendsNet = 0;
  let retainedMonthly = 0;
  if (ftActive) {
    // No dividend taxation under FT — profit imputed to partner already.
  } else if (distributeDividends) {
    irsDividends = netProfit * 0.28;
    dividendsNet = netProfit - irsDividends;
  } else {
    retainedMonthly = netProfit;
  }

  return {
    revenue,
    irc,
    ssEmployer,
    ssEmployee,
    accounting,
    otherExpenses: otherExp,
    gerSalaryGross: payGerSalary ? gerSalaryGross : 0,
    gerSalaryNet,
    gerSalaryIRS,
    gerMealMonthly: gerMealMonthlyGross,
    gerMealExempt: gerMealMonthlyExempt,
    gerMealTaxable: gerMealMonthlyTaxable,
    companyProfit,
    irsDividends,
    dividendsNet,
    retainedMonthly,
    net: gerSalaryNet + dividendsNet + imputedProfitNet,
    ivaMonthly: revenue * IVA_RATE,
    vacationMonth: vacationMonths > 0 ? b2bVacationMonth : 0,
    imputedProfitNet,
    fiscalTransparency: ftActive,
    annualTaxable,
    eni: null,
  };
}

// ENI: não há empresa separada, por isso os campos de sociedade ficam a zero.
function calcB2BEni(
  rules: TaxRules,
  revenue: number,
  accounting: number,
  otherExp: number,
  b2bVacationMonth: number,
  activity: EniActivity,
  activityYear: EniActivityYear,
): B2BResult {
  const eni = calcEni(
    rules,
    revenue,
    (accounting + otherExp) * 12,
    b2bVacationMonth > 0,
    activity,
    activityYear,
  );
  return {
    revenue,
    irc: 0,
    ssEmployer: 0,
    ssEmployee: eni.annualSS / 12,
    accounting,
    otherExpenses: otherExp,
    gerSalaryGross: 0,
    gerSalaryNet: 0,
    gerSalaryIRS: 0,
    gerMealMonthly: 0,
    gerMealExempt: 0,
    gerMealTaxable: 0,
    companyProfit: 0,
    irsDividends: 0,
    dividendsNet: 0,
    retainedMonthly: 0,
    net: eni.annualNet / 12,
    ivaMonthly: revenue * IVA_RATE,
    vacationMonth: b2bVacationMonth,
    imputedProfitNet: 0,
    fiscalTransparency: false,
    annualTaxable: eni.annualTaxable,
    eni,
  };
}

// ── Constants ─────────────────────────────────────────────────────
const MONTH_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];
const MONTH_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const VAT_MONTHS = new Set([1, 4, 8, 10]); // Feb, May, Sep, Nov (0-indexed)

const ALLOWANCE_PRESETS: Array<Omit<AllowanceInput, 'id'>> = [
  { name: 'Ajudas de custo', monthly: 0, exempt: true },
  { name: 'Subsídio de transporte', monthly: 0, exempt: false },
  { name: 'Prémio de desempenho', monthly: 0, exempt: false },
  { name: 'Teletrabalho', monthly: 22, exempt: true },
];

// Exemplos do texto por baixo dos resultados
const EXAMPLE_COSTS = [2_000, 3_500, 5_000];
const EXAMPLE_WORKING_DAYS = 22;
const EXAMPLE_MANAGER_SALARY = 1_000;
const EXAMPLE_ACCOUNTING_FEE = 100;

interface ExampleRow {
  cost: number;
  contract: number;
  eniFirstYear: number;
  eni: number;
  lda: number;
}

/** Líquido médio mensal de cada opção para o mesmo custo mensal, sem IVA, de quem paga. */
function calcExample(rules: TaxRules, cost: number): ExampleRow {
  const meal = rules.mealLimitCard;
  // Salário bruto cujo custo anual (14 salários, SS e 11 meses de refeição) iguala o do cliente.
  const gross =
    (cost * 12 - EXAMPLE_WORKING_DAYS * meal * 11) / (14 * (1 + SS_EMPLOYER_RATE));
  const eni = (year: EniActivityYear) =>
    calcB2BEni(rules, cost, 0, 0, 0, 'professional', year).net;
  return {
    cost,
    contract: calcEmployment(
      rules, gross, true, false, 6, 11, true, meal, 'card', EXAMPLE_WORKING_DAYS, [], 8,
    ).avgMonthlyNet,
    eniFirstYear: eni(1),
    eni: eni(3),
    lda: calcB2B(
      rules, cost, EXAMPLE_ACCOUNTING_FEE, 0, true, EXAMPLE_MANAGER_SALARY, managerMinSS(rules),
      true, true, false, meal, 'card', EXAMPLE_WORKING_DAYS, 0, true,
    ).net,
  };
}

// ── Component ─────────────────────────────────────────────────────
@Component({
  selector: 'app-calculator',
  templateUrl: './calculator.component.html',
  styleUrl: './calculator.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgxEchartsDirective, LeadFormComponent, RouterLink],
  providers: [provideEchartsCore({ echarts: () => import('echarts') })],
})
export class CalculatorComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly seo = inject(SeoService);

  // ── Ano fiscal ────────────────────────────────────────────────
  readonly taxYears = TAX_YEARS;
  readonly year = signal<TaxYear>(currentTaxYear());
  readonly rules = computed(() => TAX_RULES[this.year()]);
  readonly specificDeduction = computed(() => specificDeduction(this.rules()));
  readonly managerMinSS = computed(() => managerMinSS(this.rules()));

  // ── Form signals ──────────────────────────────────────────────
  readonly grossSalary = signal(3_000);
  readonly b2bRevenue = signal(4_500);
  // Cada forma jurídica guarda os seus custos: um ENI abre atividade sem custos e, no regime
  // simplificado, não é obrigado a ter contabilista.
  private readonly setupCosts = { lda: signal(360), eni: signal(0) };
  private readonly accountingFees = { lda: signal(100), eni: signal(0) };
  readonly otherExpenses = signal(0);
  readonly ssMin = signal(managerMinSS(this.rules()));
  readonly legalForm = signal<'lda' | 'eni'>('lda');
  readonly eniActivity = signal<EniActivity>('professional');
  readonly eniActivityYear = signal<EniActivityYear>(3);
  readonly startMonth = signal(1);

  // Contract extras
  readonly include1314 = signal(true);
  readonly duodecimos = signal(false);
  readonly sub13Month = signal(6);    // June
  readonly sub14Month = signal(11);   // November
  readonly includeMeal = signal(true);
  readonly mealDaily = signal(this.rules().mealLimitCard);
  readonly mealMethod = signal<'cash' | 'card'>('card');
  readonly workingDays = signal(22);
  readonly allowances = signal<AllowanceInput[]>([]);
  readonly vacationMonth = signal(8);

  // B2B extras
  readonly addIVA = signal(true);
  readonly b2bVacationMonth = signal(0);          // 0 = none
  readonly fiscalTransparency = signal(true);

  // Extraction mode
  readonly payGerSalary = signal(true);
  readonly gerSalary = signal(1_000);
  readonly include1314Ger = signal(true);
  readonly gerIncludeMeal = signal(false);
  readonly gerMealDaily = signal(this.rules().mealLimitCard);
  readonly gerMealMethod = signal<'cash' | 'card'>('card');
  readonly gerWorkingDays = signal(22);
  readonly distributeDividends = signal(true);

  readonly ssEmployerAuto = computed(() =>
    this.payGerSalary() ? Math.max(this.gerSalary(), this.rules().ias) * SS_EMPLOYER_RATE : this.ssMin(),
  );

  readonly setupCostField = computed(() => this.setupCosts[this.legalForm()]);
  readonly accountingFeeField = computed(() => this.accountingFees[this.legalForm()]);
  readonly setupCost = computed(() => this.setupCostField()());
  readonly accountingFee = computed(() => this.accountingFeeField()());

  readonly eniActivities = ENI_ACTIVITIES;
  readonly simplifiedRegimeLimit = SIMPLIFIED_REGIME_LIMIT;

  readonly exampleManagerSalary = EXAMPLE_MANAGER_SALARY;
  readonly exampleAccountingFee = EXAMPLE_ACCOUNTING_FEE;
  readonly examples = computed(() => EXAMPLE_COSTS.map((cost) => calcExample(this.rules(), cost)));

  readonly monthOptions = MONTH_FULL.map((label, i) => ({ value: i + 1, label }));
  readonly allowancePresets = ALLOWANCE_PRESETS;

  private allowanceSeq = 0;

  readonly isBrowser = isPlatformBrowser(this.platformId);

  constructor() {
    const year = this.year();
    this.seo.apply({
      title: `Recibos Verdes, Empresa ou Contrato: Simulador B2B ${year}`,
      description:
        `Calculadora de recibos verdes, empresa unipessoal ou contrato em Portugal. Compara o líquido em ${year} com IRS, Segurança Social, IVA e subsídios.`,
      path: '/calculadora/',
    });
    this.seo.setJsonLd('calc-app', {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `Calculadora de recibos verdes, empresa ou contrato · Portugal ${year}`,
      url: 'https://worksmart.pt/calculadora/',
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'All',
      inLanguage: 'pt-PT',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    });
    if (this.isBrowser) {
      this.startMonth.set(new Date().getMonth() + 1);
    }
  }

  // ── Computed results ──────────────────────────────────────────
  readonly employment = computed(() =>
    calcEmployment(
      this.rules(),
      this.grossSalary(),
      this.include1314(),
      this.duodecimos(),
      this.sub13Month(),
      this.sub14Month(),
      this.includeMeal(),
      this.mealDaily(),
      this.mealMethod(),
      this.workingDays(),
      this.allowances(),
      this.vacationMonth(),
    ),
  );

  readonly b2b = computed(() => (this.legalForm() === 'eni' ? this.eniResult() : this.ldaResult()));

  private readonly eniResult = computed(() =>
    calcB2BEni(
      this.rules(),
      this.b2bRevenue(),
      this.accountingFee(),
      this.otherExpenses(),
      this.b2bVacationMonth(),
      this.eniActivity(),
      this.eniActivityYear(),
    ),
  );

  private readonly ldaResult = computed(() =>
    calcB2B(
      this.rules(),
      this.b2bRevenue(),
      this.accountingFee(),
      this.otherExpenses(),
      this.payGerSalary(),
      this.gerSalary(),
      this.ssMin(),
      this.distributeDividends(),
      this.include1314Ger(),
      this.gerIncludeMeal(),
      this.gerMealDaily(),
      this.gerMealMethod(),
      this.gerWorkingDays(),
      this.b2bVacationMonth(),
      this.fiscalTransparency(),
    ),
  );

  readonly monthlyDiff = computed(
    () => this.b2b().net - this.employment().avgMonthlyNet,
  );

  readonly breakEvenMonth = computed(() => {
    const diff = this.monthlyDiff();
    if (diff <= 0) return null;
    return Math.max(1, Math.ceil(this.setupCost() / diff));
  });

  readonly annual = computed(() => {
    const emp = this.employment();
    const b2b = this.b2b();
    return {
      employment: emp.annualNet,
      employmentExempt: emp.annualExempt,
      b2bPersonal: b2b.net * 12 - this.setupCost(),
      b2bRetained: b2b.retainedMonthly * 12,
    };
  });

  /** Lucros que ficam na empresa em vez de serem distribuídos. */
  readonly retainsProfit = computed(
    () => !this.b2b().eni && !this.b2b().fiscalTransparency && !this.distributeDividends(),
  );

  readonly simplifiedRegimeWarning = computed(
    () => (this.b2b().eni?.annualRevenue ?? 0) > SIMPLIFIED_REGIME_LIMIT,
  );

  readonly isencaoWarning = computed(
    () => !this.addIVA() && this.b2bRevenue() * 12 > this.rules().vatExemptionLimit,
  );

  readonly patrimonyChartOptions = computed<EChartsOption>(() => {
    const emp = this.employment();
    const b2b = this.b2b();
    const start = this.startMonth() - 1;
    const setup = this.setupCost();
    const iva = this.addIVA();
    const retained = this.retainsProfit();

    const labels = Array.from(
      { length: 12 },
      (_, i) => MONTH_SHORT[(start + i) % 12],
    );

    // Contract: simple running sum of monthly net
    let empBal = 0;
    const empCum = Array.from({ length: 12 }, (_, i) => {
      empBal += emp.monthly[(start + i) % 12].net;
      return Math.round(empBal);
    });

    // Personal (sócio): salary net + dividends net. Setup cost paid
    // out of the owner's pocket at incorporation.
    let personalBal = 0;
    // Company: retained profit + IVA held; dips on quarterly IVA months.
    let companyBal = 0;
    const personalCum: number[] = [];
    const companyCum: number[] = [];
    const combinedCum: number[] = [];
    for (let i = 0; i < 12; i++) {
      const cal = (start + i) % 12;
      personalBal += b2b.net;
      if (i === 0) personalBal -= setup;

      companyBal += b2b.retainedMonthly;
      if (iva) {
        companyBal += b2b.ivaMonthly;
        if (VAT_MONTHS.has(cal)) companyBal -= 3 * b2b.ivaMonthly;
      }

      personalCum.push(Math.round(personalBal));
      companyCum.push(Math.round(companyBal));
      combinedCum.push(Math.round(personalBal + companyBal));
    }

    const fe = (v: number) =>
      `€${Math.round(v).toLocaleString('pt-PT')}`;

    const series: any[] = [
      {
        name: 'Contrato',
        type: 'line',
        data: empCum,
        smooth: false,
        symbol: 'circle',
        symbolSize: 4,
        lineStyle: { color: '#006400', width: 2 },
        itemStyle: { color: '#006400' },
      },
    ];

    if (retained) {
      series.push(
        {
          name: 'Sócio',
          type: 'line',
          data: personalCum,
          smooth: false,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { color: '#8b2020', width: 2 },
          itemStyle: { color: '#8b2020' },
        },
        {
          name: 'Empresa',
          type: 'line',
          data: companyCum,
          smooth: false,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { color: '#c2410c', width: 2, type: 'dashed' },
          itemStyle: { color: '#c2410c' },
        },
        {
          name: 'Empresa + Sócio',
          type: 'line',
          data: combinedCum,
          smooth: false,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { color: '#4a0404', width: 2.5 },
          itemStyle: { color: '#4a0404' },
        },
      );
    } else {
      series.push({
        name: 'B2B',
        type: 'line',
        data: combinedCum,
        smooth: false,
        symbol: 'circle',
        symbolSize: 4,
        lineStyle: { color: '#8b2020', width: 2 },
        itemStyle: { color: '#8b2020' },
      });
    }

    const legendData = retained
      ? ['Contrato', 'Sócio', 'Empresa', 'Empresa + Sócio']
      : ['Contrato', 'B2B'];

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1e293b',
        borderColor: '#334155',
        padding: 12,
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        formatter: (params: any) => {
          const i: number = params[0].dataIndex;
          const cal = (start + i) % 12;
          const isVat = iva && VAT_MONTHS.has(cal);
          const dot = (c: string) =>
            `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${c};margin-right:6px;vertical-align:middle"></span>`;
          let html = `<div style="font-weight:700;font-size:13px;margin-bottom:8px">${params[0].axisValue}</div>`;
          html += `<div>${dot('#4ade80')}Contrato: <strong>${fe(empCum[i])}</strong></div>`;
          if (retained) {
            html += `<div>${dot('#f87171')}Sócio: <strong>${fe(personalCum[i])}</strong></div>`;
            html += `<div>${dot('#fb923c')}Empresa: <strong>${fe(companyCum[i])}</strong></div>`;
            html += `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #334155">${dot('#fde68a')}Empresa + Sócio: <strong>${fe(combinedCum[i])}</strong></div>`;
          } else {
            html += `<div>${dot('#f87171')}B2B: <strong>${fe(combinedCum[i])}</strong></div>`;
          }
          if (isVat) {
            html += `<div style="color:#fbbf24;margin-top:6px">⚠ Entrega IVA trimestral: −${fe(b2b.ivaMonthly * 3)}</div>`;
          } else if (iva && b2b.ivaMonthly > 0) {
            html += `<div style="color:#94a3b8;margin-top:4px">IVA retido este mês: +${fe(b2b.ivaMonthly)}</div>`;
          }
          return html;
        },
      },
      legend: {
        data: legendData,
        textStyle: { color: '#6b6760', fontSize: 12 },
        top: 4,
      },
      grid: { left: 12, right: 16, bottom: 24, top: 40, containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#e8e5df' } },
        axisTick: { show: false },
        axisLabel: { color: '#6b6760', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          formatter: '€{value}',
          color: '#6b6760',
          fontSize: 11,
        },
        splitLine: { lineStyle: { color: '#f0ede8' } },
      },
      series,
    };
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    const emp = this.employment();
    const b2b = this.b2b();
    const start = this.startMonth() - 1;
    const setup = this.setupCost();
    const hasSalary = this.payGerSalary();
    const hasDividends = this.distributeDividends() && !b2b.fiscalTransparency;
    const iva = this.addIVA();
    const vacMonth0 = this.vacationMonth() - 1;
    const b2bVacMonth0 = b2b.vacationMonth > 0 ? b2b.vacationMonth - 1 : -1;

    const labels = Array.from(
      { length: 12 },
      (_, i) => MONTH_SHORT[(start + i) % 12],
    );

    const empData = Array.from({ length: 12 }, (_, i) =>
      Math.round(emp.monthly[(start + i) % 12].net),
    );

    const b2bData = Array.from({ length: 12 }, (_, i) =>
      Math.round(i === 0 ? b2b.net - setup : b2b.net),
    );

    // IVA markline only when user adds IVA
    const vatMarkData = iva
      ? labels
          .map((xAxis, i) =>
            VAT_MONTHS.has((start + i) % 12) ? { xAxis } : null,
          )
          .filter((x): x is { xAxis: string } => x !== null)
      : [];

    // Vacation markline on contract series
    const vacIdx = labels.findIndex(
      (_, i) => (start + i) % 12 === vacMonth0,
    );
    const vacationMark =
      vacIdx >= 0 ? [{ xAxis: labels[vacIdx] }] : [];

    const b2bVacIdx =
      b2bVacMonth0 >= 0
        ? labels.findIndex((_, i) => (start + i) % 12 === b2bVacMonth0)
        : -1;
    const b2bVacationMark =
      b2bVacIdx >= 0 ? [{ xAxis: labels[b2bVacIdx] }] : [];

    const fe = (v: number) =>
      `€${Math.round(v).toLocaleString('pt-PT')}`;

    const empTooltip = (i: number): string => {
      const mb = emp.monthly[(start + i) % 12];
      let html = `<div style="color:#94a3b8;font-size:10px;font-weight:700;margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em">Contrato</div>`;
      html += `<div>Salário base: ${fe(mb.base)}</div>`;
      if (mb.sub13 > 0)
        html += `<div style="color:#60a5fa">13.º: +${fe(mb.sub13)}</div>`;
      if (mb.sub14 > 0)
        html += `<div style="color:#60a5fa">14.º: +${fe(mb.sub14)}</div>`;
      if (mb.mealGross > 0) {
        html += `<div>Subs. alimentação: ${fe(mb.mealGross)}`;
        if (mb.mealTaxable > 0) {
          html += ` <span style="color:#f87171">(${fe(mb.mealTaxable)} tribut.)</span>`;
        }
        html += `</div>`;
      }
      if (mb.allowancesTaxable > 0)
        html += `<div>Outros subs.: ${fe(mb.allowancesTaxable)}</div>`;
      if (mb.allowancesExempt > 0)
        html += `<div>Outros subs. (isentos): ${fe(mb.allowancesExempt)}</div>`;
      html += `<div style="color:#f87171">SS (11%): −${fe(mb.ssEmployee)}</div>`;
      html += `<div style="color:#f87171">IRS: −${fe(mb.irs)}</div>`;
      if (mb.isVacation) {
        html += `<div style="color:#a78bfa;margin-top:4px">🏖 Férias: sem subs. alimentação</div>`;
      }
      html += `<div style="font-weight:700;margin-top:6px;border-top:1px solid #334155;padding-top:6px">Líquido: ${fe(mb.net)}</div>`;
      return html;
    };

    const b2bTooltip = (i: number): string => {
      const isFirst = i === 0;
      const cal = (start + i) % 12;
      const isVat = iva && VAT_MONTHS.has(cal);
      const isB2BVacation = cal === b2bVacMonth0;
      const b2bNet = isFirst ? b2b.net - setup : b2b.net;
      const ircLabel = b2b.fiscalTransparency
        ? 'IRC (transparência)'
        : hasSalary
          ? 'IRC (org.)'
          : 'IRC (simpl.)';
      const ssLabel = hasSalary ? 'SS empregador (23,75%)' : 'SS gerente';

      let html = `<div style="color:#94a3b8;font-size:10px;font-weight:700;margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em">B2B</div>`;
      html += `<div>Faturação: ${isB2BVacation ? '<span style="color:#a78bfa">€0 (férias)</span>' : fe(b2b.revenue)}</div>`;
      if (iva && !isB2BVacation) {
        html += `<div style="color:#fbbf24">+ IVA 23% cobrado: ${fe(b2b.ivaMonthly)}</div>`;
      }
      if (b2b.eni) {
        html += `<div style="color:#f87171">SS (${this.fmtPercent(b2b.eni.ssRate)}%): −${fe(b2b.ssEmployee)}</div>`;
        html += `<div style="color:#f87171">IRS (cat. B): −${fe(b2b.eni.annualIRS / 12)}</div>`;
      } else {
        html += `<div style="color:#f87171">${ircLabel}: −${fe(b2b.irc)}</div>`;
        html += `<div style="color:#f87171">${ssLabel}: −${fe(b2b.ssEmployer)}</div>`;
      }
      if (b2b.accounting > 0) {
        html += `<div style="color:#f87171">Contabilidade: −${fe(b2b.accounting)}</div>`;
      }
      if (b2b.otherExpenses > 0) {
        html += `<div style="color:#f87171">Outros: −${fe(b2b.otherExpenses)}</div>`;
      }

      if (hasSalary && !b2b.eni) {
        html += `<div style="border-top:1px solid #334155;margin-top:5px;padding-top:5px">`;
        html += `<div>Salário bruto: ${fe(b2b.gerSalaryGross)}</div>`;
        html += `<div style="color:#f87171">SS gerente (11%): −${fe(b2b.ssEmployee)}</div>`;
        html += `<div style="color:#f87171">IRS s/salário: −${fe(b2b.gerSalaryIRS)}</div>`;
        html += `<div style="font-weight:600">→ Salário líq.: ${fe(b2b.gerSalaryNet)}</div>`;
        html += `</div>`;
      }

      if (b2b.eni) {
        html += `<div style="color:#94a3b8;margin-top:5px">Rend. tributável: ${fe(b2b.annualTaxable / 12)}/mês</div>`;
      } else if (b2b.fiscalTransparency) {
        html += `<div style="border-top:1px solid #334155;margin-top:5px;padding-top:5px">`;
        html += `<div style="color:#a78bfa;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin-bottom:3px">Transparência fiscal</div>`;
        html += `<div>Lucro imputado: ${fe(b2b.annualTaxable / 12)}</div>`;
        html += `<div style="font-weight:600">→ Imputação líq.: ${fe(b2b.imputedProfitNet)}</div>`;
        html += `</div>`;
      } else if (hasDividends) {
        html += `<div style="border-top:1px solid #334155;margin-top:5px;padding-top:5px">`;
        html += `<div>Lucro empresa: ${fe(Math.max(0, b2b.companyProfit))}</div>`;
        html += `<div style="color:#f87171">IRS divid. (28%): −${fe(b2b.irsDividends)}</div>`;
        html += `<div style="font-weight:600">→ Dividendos: ${fe(b2b.dividendsNet)}</div>`;
        html += `</div>`;
      } else {
        html += `<div style="color:#fbbf24;margin-top:5px">Lucro retido: ${fe(b2b.retainedMonthly)}/mês</div>`;
      }

      if (isFirst && setup > 0)
        html += `<div style="color:#f87171">Setup (1.ª vez): −${fe(setup)}</div>`;
      if (isVat)
        html += `<div style="color:#fbbf24;margin-top:4px">⚠ IVA trimestral entregue: ${fe(b2b.ivaMonthly * 3)}</div>`;
      if (isB2BVacation)
        html += `<div style="color:#a78bfa;margin-top:4px">🏖 Férias B2B: sem faturação este mês</div>`;
      html += `<div style="font-weight:700;margin-top:6px;border-top:1px solid #334155;padding-top:6px">Líquido pessoal: ${fe(b2bNet)}</div>`;
      return html;
    };

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1e293b',
        borderColor: '#334155',
        padding: 14,
        textStyle: { color: '#f1f5f9', fontSize: 13 },
        formatter: (params: any) => {
          const i: number = params[0].dataIndex;
          return `
            <div style="font-weight:700;font-size:14px;margin-bottom:10px">${params[0].axisValue}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;min-width:360px">
              <div>${empTooltip(i)}</div>
              <div>${b2bTooltip(i)}</div>
            </div>
          `;
        },
      },
      legend: {
        data: ['Contrato', 'B2B'],
        textStyle: { color: '#6b6760', fontSize: 13 },
        top: 4,
      },
      grid: { left: 12, right: 16, bottom: 24, top: 40, containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#e8e5df' } },
        axisTick: { show: false },
        axisLabel: { color: '#6b6760', fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          formatter: '€{value}',
          color: '#6b6760',
          fontSize: 11,
        },
        splitLine: { lineStyle: { color: '#f0ede8' } },
      },
      series: [
        {
          name: 'Contrato',
          type: 'line',
          data: empData,
          smooth: false,
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { color: '#006400', width: 2.5 },
          itemStyle: { color: '#006400' },
          areaStyle: { color: 'rgba(0,100,0,0.06)' },
          markLine: vacationMark.length
            ? {
                silent: true,
                symbol: ['none', 'none'],
                lineStyle: {
                  color: '#a78bfa',
                  type: 'dotted',
                  width: 1.5,
                },
                label: {
                  position: 'insideStartTop',
                  color: '#a78bfa',
                  fontSize: 10,
                  formatter: '🏖 Férias',
                },
                data: vacationMark,
              }
            : undefined,
        },
        {
          name: 'B2B',
          type: 'line',
          data: b2bData,
          smooth: false,
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { color: '#8b2020', width: 2.5 },
          itemStyle: { color: '#8b2020' },
          areaStyle: { color: 'rgba(139,32,32,0.06)' },
          markLine:
            vatMarkData.length || b2bVacationMark.length
              ? {
                  silent: true,
                  symbol: ['none', 'none'],
                  lineStyle: {
                    color: '#f59e0b',
                    type: 'dashed',
                    width: 1.5,
                  },
                  label: {
                    position: 'insideStartTop',
                    color: '#f59e0b',
                    fontSize: 10,
                  },
                  data: [
                    ...vatMarkData.map((m) => ({
                      ...m,
                      label: { formatter: 'IVA', color: '#f59e0b' },
                      lineStyle: {
                        color: '#f59e0b',
                        type: 'dashed' as const,
                        width: 1.5,
                      },
                    })),
                    ...b2bVacationMark.map((m) => ({
                      ...m,
                      label: { formatter: '🏖 Férias', color: '#a78bfa' },
                      lineStyle: {
                        color: '#a78bfa',
                        type: 'dotted' as const,
                        width: 1.5,
                      },
                    })),
                  ],
                }
              : undefined,
        },
      ],
    };
  });

  // ── Mudança de ano ────────────────────────────────────────────
  // Atualiza os valores por defeito que dependem do ano, sem tocar nos que o utilizador alterou.
  setYear(event: Event): void {
    const year = +(event.target as HTMLSelectElement).value as TaxYear;
    const prev = this.rules();
    const next = TAX_RULES[year];
    if (this.ssMin() === managerMinSS(prev)) this.ssMin.set(managerMinSS(next));
    if (this.mealDaily() === mealLimit(prev, this.mealMethod())) {
      this.mealDaily.set(mealLimit(next, this.mealMethod()));
    }
    if (this.gerMealDaily() === mealLimit(prev, this.gerMealMethod())) {
      this.gerMealDaily.set(mealLimit(next, this.gerMealMethod()));
    }
    this.year.set(year);
  }

  // ── Formatting ────────────────────────────────────────────────
  fmt(v: number): string {
    return Math.round(v).toLocaleString('pt-PT');
  }

  fmtCents(v: number): string {
    return v.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  fmtPercent(rate: number): string {
    return (rate * 100).toLocaleString('pt-PT', { maximumFractionDigits: 1 });
  }

  fmtSigned(v: number): string {
    const abs = Math.abs(Math.round(v));
    return `${v >= 0 ? '+' : '−'}€${abs.toLocaleString('pt-PT')}`;
  }

  // ── Generic signal event handlers ────────────────────────────
  updateNum(sig: WritableSignal<number>, event: Event): void {
    const v = +(event.target as HTMLInputElement).value;
    if (isFinite(v) && v >= 0) sig.set(v);
  }

  updateSelectStr<T extends string>(
    sig: WritableSignal<T>,
    event: Event,
  ): void {
    sig.set((event.target as HTMLSelectElement).value as T);
  }

  updateSelectNum(sig: WritableSignal<number>, event: Event): void {
    const v = +(event.target as HTMLSelectElement).value;
    if (isFinite(v)) sig.set(v);
  }

  setEniActivityYear(event: Event): void {
    this.eniActivityYear.set(+(event.target as HTMLSelectElement).value as EniActivityYear);
  }

  togglePayGerSalary(event: Event): void {
    this.payGerSalary.set((event.target as HTMLInputElement).checked);
  }

  toggleDistributeDividends(event: Event): void {
    this.distributeDividends.set((event.target as HTMLInputElement).checked);
  }

  toggleBool(sig: WritableSignal<boolean>, event: Event): void {
    sig.set((event.target as HTMLInputElement).checked);
  }

  // ── Meal method radio ─────────────────────────────────────────
  setMealMethod(method: 'cash' | 'card'): void {
    this.mealMethod.set(method);
    const limit = mealLimit(this.rules(), method);
    const otherLimit = mealLimit(this.rules(), method === 'card' ? 'cash' : 'card');
    if (this.mealDaily() === otherLimit) this.mealDaily.set(limit);
  }

  setGerMealMethod(method: 'cash' | 'card'): void {
    this.gerMealMethod.set(method);
    const limit = mealLimit(this.rules(), method);
    const otherLimit = mealLimit(this.rules(), method === 'card' ? 'cash' : 'card');
    if (this.gerMealDaily() === otherLimit) this.gerMealDaily.set(limit);
  }

  // ── Allowances ────────────────────────────────────────────────
  addAllowance(preset?: Omit<AllowanceInput, 'id'>): void {
    const row: AllowanceInput = preset
      ? { id: `a${++this.allowanceSeq}`, ...preset }
      : {
          id: `a${++this.allowanceSeq}`,
          name: '',
          monthly: 0,
          exempt: false,
        };
    this.allowances.update((a) => [...a, row]);
  }

  removeAllowance(id: string): void {
    this.allowances.update((a) => a.filter((x) => x.id !== id));
  }

  updateAllowanceName(id: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.allowances.update((a) =>
      a.map((x) => (x.id === id ? { ...x, name: value } : x)),
    );
  }

  updateAllowanceMonthly(id: string, event: Event): void {
    const v = +(event.target as HTMLInputElement).value;
    if (!isFinite(v) || v < 0) return;
    this.allowances.update((a) =>
      a.map((x) => (x.id === id ? { ...x, monthly: v } : x)),
    );
  }

  toggleAllowanceExempt(id: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.allowances.update((a) =>
      a.map((x) => (x.id === id ? { ...x, exempt: checked } : x)),
    );
  }
}
