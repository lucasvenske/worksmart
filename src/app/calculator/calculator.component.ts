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
import { Meta, Title } from '@angular/platform-browser';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';

// ── IRS 2026 progressive brackets ────────────────────────────────
const IRS_BRACKETS = [
  { limit: 7_703, rate: 0.13 },
  { limit: 11_623, rate: 0.18 },
  { limit: 16_472, rate: 0.23 },
  { limit: 21_321, rate: 0.26 },
  { limit: 27_146, rate: 0.33 },
  { limit: 39_791, rate: 0.37 },
  { limit: 51_997, rate: 0.435 },
  { limit: 81_199, rate: 0.45 },
  { limit: Infinity, rate: 0.48 },
];

const IVA_RATE = 0.23;
const ISENCAO_THRESHOLD = 15_000;           // Art. 53.º CIVA 2026
const MEAL_LIMIT_CASH = 6.0;                // €/dia isento (dinheiro)
const MEAL_LIMIT_CARD = 10.2;               // €/dia isento (cartão)

function progressiveTax(income: number): number {
  let tax = 0;
  let prev = 0;
  for (const { limit, rate } of IRS_BRACKETS) {
    if (income <= prev) break;
    tax += (Math.min(income, limit) - prev) * rate;
    prev = limit;
  }
  return tax;
}

function annualIRS(annualTaxable: number, ssAnnual: number): number {
  const specific = Math.max(ssAnnual, 4_104);
  return Math.max(0, progressiveTax(Math.max(0, annualTaxable - specific)) - 600);
}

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
  const mealLimit = mealMethod === 'card' ? MEAL_LIMIT_CARD : MEAL_LIMIT_CASH;
  const mealDailyExempt = Math.min(mealDaily, mealLimit);
  const mealDailyTaxable = Math.max(0, mealDaily - mealLimit);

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

  const annualSSEmployee = annualTaxable * 0.11;
  const annualSSEmployer = annualTaxable * 0.2375;
  const annualIrs = annualIRS(annualTaxable, annualSSEmployee);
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
    const ssEmployeeM = taxable * 0.11;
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
}

function calcB2B(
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
): B2BResult {
  // Annual salary cost amortised over 12 months. With 13.º/14.º, the
  // monthly average is gross × 14/12.
  const salaryMonths = include1314Ger ? 14 : 12;
  const gerSalaryAnnual = payGerSalary ? gerSalaryGross * salaryMonths : 0;
  const gerSalaryAvgMonthly = gerSalaryAnnual / 12;

  // Meal voucher for gerente (only when salary active)
  const mealOn = payGerSalary && gerIncludeMeal;
  const mealLimit = gerMealMethod === 'card' ? MEAL_LIMIT_CARD : MEAL_LIMIT_CASH;
  const gerMealMonthlyGross = mealOn ? gerWorkingDays * gerMealDaily : 0;
  const gerMealMonthlyExempt = mealOn
    ? gerWorkingDays * Math.min(gerMealDaily, mealLimit)
    : 0;
  const gerMealMonthlyTaxable = gerMealMonthlyGross - gerMealMonthlyExempt;
  const gerMealAnnualGross = gerMealMonthlyGross * 12;
  const gerMealAnnualTaxable = gerMealMonthlyTaxable * 12;

  // SS is applied to salary + taxable meal portion
  const ssBaseAnnual = gerSalaryAnnual + gerMealAnnualTaxable;
  const ssEmployeeAnnual = ssBaseAnnual * 0.11;
  const ssEmployerAnnual = payGerSalary
    ? ssBaseAnnual * 0.2375
    : ssMin * 12;

  const ssEmployee = ssEmployeeAnnual / 12;
  const ssEmployer = ssEmployerAnnual / 12;

  let annualTaxable: number;
  if (payGerSalary) {
    // All meal voucher paid is deductible in IRC (whether or not exempt
    // from IRS at the employee level).
    const annualDeductible =
      gerSalaryAnnual +
      ssEmployerAnnual +
      gerMealAnnualGross +
      (accounting + otherExp) * 12;
    annualTaxable = Math.max(0, revenue * 12 - annualDeductible);
  } else {
    annualTaxable = revenue * 12 * 0.75;
  }

  const annualIRC =
    Math.min(25_000, annualTaxable) * 0.17 +
    Math.max(0, annualTaxable - 25_000) * 0.21 +
    annualTaxable * 0.015;
  const irc = annualIRC / 12;

  let gerSalaryNet = 0;
  let gerSalaryIRS = 0;
  if (payGerSalary) {
    // IRS base: salary + taxable meal; exempt meal is added back to net
    // after tax. Specific deduction = max(SS paid, €4 104).
    const gerIrsBase = gerSalaryAnnual + gerMealAnnualTaxable;
    const annualGerIRS = annualIRS(gerIrsBase, ssEmployeeAnnual);
    gerSalaryIRS = annualGerIRS / 12;
    const gerNetAnnual =
      gerSalaryAnnual +
      gerMealAnnualGross -
      ssEmployeeAnnual -
      annualGerIRS;
    gerSalaryNet = gerNetAnnual / 12;
  }

  const companyProfit =
    revenue -
    gerSalaryAvgMonthly -
    ssEmployer -
    gerMealMonthlyGross -
    accounting -
    otherExp -
    irc;
  const netProfit = Math.max(0, companyProfit);

  let irsDividends = 0;
  let dividendsNet = 0;
  let retainedMonthly = 0;
  if (distributeDividends) {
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
    net: gerSalaryNet + dividendsNet,
    ivaMonthly: revenue * IVA_RATE,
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

// ── Component ─────────────────────────────────────────────────────
@Component({
  selector: 'app-calculator',
  templateUrl: './calculator.component.html',
  styleUrl: './calculator.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgxEchartsDirective],
  providers: [provideEchartsCore({ echarts: () => import('echarts') })],
})
export class CalculatorComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly titleSvc = inject(Title);
  private readonly metaSvc = inject(Meta);

  // ── Form signals ──────────────────────────────────────────────
  readonly grossSalary = signal(3_000);
  readonly b2bRevenue = signal(4_500);
  readonly setupCost = signal(360);
  readonly accountingFee = signal(100);
  readonly otherExpenses = signal(0);
  readonly ssMin = signal(172);
  readonly legalForm = signal<'lda' | 'eni'>('lda');
  readonly startMonth = signal(1);

  // Contract extras
  readonly include1314 = signal(true);
  readonly duodecimos = signal(false);
  readonly sub13Month = signal(6);    // June
  readonly sub14Month = signal(11);   // November
  readonly includeMeal = signal(true);
  readonly mealDaily = signal(MEAL_LIMIT_CARD);
  readonly mealMethod = signal<'cash' | 'card'>('card');
  readonly workingDays = signal(22);
  readonly allowances = signal<AllowanceInput[]>([]);
  readonly vacationMonth = signal(8);

  // B2B extras
  readonly addIVA = signal(true);

  // Extraction mode
  readonly payGerSalary = signal(false);
  readonly gerSalary = signal(1_000);
  readonly include1314Ger = signal(true);
  readonly gerIncludeMeal = signal(false);
  readonly gerMealDaily = signal(MEAL_LIMIT_CARD);
  readonly gerMealMethod = signal<'cash' | 'card'>('card');
  readonly gerWorkingDays = signal(22);
  readonly distributeDividends = signal(true);

  readonly ssEmployerAuto = computed(() =>
    this.payGerSalary() ? this.gerSalary() * 0.2375 : this.ssMin(),
  );

  readonly monthOptions = MONTH_FULL.map((label, i) => ({ value: i + 1, label }));
  readonly allowancePresets = ALLOWANCE_PRESETS;

  private allowanceSeq = 0;

  readonly isBrowser = isPlatformBrowser(this.platformId);

  constructor() {
    this.titleSvc.setTitle('Calculadora B2B vs Contrato Portugal 2026 | WorkSmart');
    this.metaSvc.updateTag({
      name: 'description',
      content:
        'Compara o rendimento líquido entre contrato de trabalho e empresa B2B em Portugal. Inclui IRC, IRS, SS, IVA, 13.º/14.º e subsídio de alimentação para 2026.',
    });
    if (this.isBrowser) {
      this.startMonth.set(new Date().getMonth() + 1);
    }
  }

  // ── Computed results ──────────────────────────────────────────
  readonly employment = computed(() =>
    calcEmployment(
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

  readonly b2b = computed(() =>
    calcB2B(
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
    ),
  );

  readonly monthlyDiff = computed(
    () => this.b2b().net - this.employment().avgMonthlyNet,
  );

  readonly breakEvenMonth = computed(() => {
    const diff = this.monthlyDiff();
    if (diff <= 0) return null;
    return Math.ceil(this.setupCost() / diff);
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

  readonly isencaoWarning = computed(
    () => !this.addIVA() && this.b2bRevenue() * 12 > ISENCAO_THRESHOLD,
  );

  readonly patrimonyChartOptions = computed<EChartsOption>(() => {
    const emp = this.employment();
    const b2b = this.b2b();
    const start = this.startMonth() - 1;
    const setup = this.setupCost();
    const iva = this.addIVA();
    const retained = !this.distributeDividends();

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
      personalBal += b2b.gerSalaryNet + b2b.dividendsNet;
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
    const hasDividends = this.distributeDividends();
    const iva = this.addIVA();
    const vacMonth0 = this.vacationMonth() - 1;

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
      const isVat = iva && VAT_MONTHS.has((start + i) % 12);
      const b2bNet = isFirst ? b2b.net - setup : b2b.net;
      const ircLabel = hasSalary ? 'IRC (org.)' : 'IRC (simpl.)';
      const ssLabel = hasSalary ? 'SS empregador (23,75%)' : 'SS gerente';

      let html = `<div style="color:#94a3b8;font-size:10px;font-weight:700;margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em">B2B</div>`;
      html += `<div>Faturação: ${fe(b2b.revenue)}</div>`;
      if (iva) {
        html += `<div style="color:#fbbf24">+ IVA 23% cobrado: ${fe(b2b.ivaMonthly)}</div>`;
      }
      html += `<div style="color:#f87171">${ircLabel}: −${fe(b2b.irc)}</div>`;
      html += `<div style="color:#f87171">${ssLabel}: −${fe(b2b.ssEmployer)}</div>`;
      html += `<div style="color:#f87171">Contabilidade: −${fe(b2b.accounting)}</div>`;
      if (b2b.otherExpenses > 0) {
        html += `<div style="color:#f87171">Outros: −${fe(b2b.otherExpenses)}</div>`;
      }

      if (hasSalary) {
        html += `<div style="border-top:1px solid #334155;margin-top:5px;padding-top:5px">`;
        html += `<div>Salário bruto: ${fe(b2b.gerSalaryGross)}</div>`;
        html += `<div style="color:#f87171">SS gerente (11%): −${fe(b2b.ssEmployee)}</div>`;
        html += `<div style="color:#f87171">IRS s/salário: −${fe(b2b.gerSalaryIRS)}</div>`;
        html += `<div style="font-weight:600">→ Salário líq.: ${fe(b2b.gerSalaryNet)}</div>`;
        html += `</div>`;
      }

      if (hasDividends) {
        html += `<div style="border-top:1px solid #334155;margin-top:5px;padding-top:5px">`;
        html += `<div>Lucro empresa: ${fe(Math.max(0, b2b.companyProfit))}</div>`;
        html += `<div style="color:#f87171">IRS divid. (28%): −${fe(b2b.irsDividends)}</div>`;
        html += `<div style="font-weight:600">→ Dividendos: ${fe(b2b.dividendsNet)}</div>`;
        html += `</div>`;
      } else {
        html += `<div style="color:#fbbf24;margin-top:5px">Lucro retido: ${fe(b2b.retainedMonthly)}/mês</div>`;
      }

      if (isFirst)
        html += `<div style="color:#f87171">Setup (1.ª vez): −${fe(setup)}</div>`;
      if (isVat)
        html += `<div style="color:#fbbf24;margin-top:4px">⚠ IVA trimestral entregue: ${fe(b2b.ivaMonthly * 3)}</div>`;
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
          markLine: vatMarkData.length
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
                  formatter: 'IVA',
                },
                data: vatMarkData,
              }
            : undefined,
        },
      ],
    };
  });

  // ── Formatting ────────────────────────────────────────────────
  fmt(v: number): string {
    return Math.round(v).toLocaleString('pt-PT');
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
    const limit = method === 'card' ? MEAL_LIMIT_CARD : MEAL_LIMIT_CASH;
    const otherLimit = method === 'card' ? MEAL_LIMIT_CASH : MEAL_LIMIT_CARD;
    if (this.mealDaily() === otherLimit) this.mealDaily.set(limit);
  }

  setGerMealMethod(method: 'cash' | 'card'): void {
    this.gerMealMethod.set(method);
    const limit = method === 'card' ? MEAL_LIMIT_CARD : MEAL_LIMIT_CASH;
    const otherLimit = method === 'card' ? MEAL_LIMIT_CASH : MEAL_LIMIT_CARD;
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
