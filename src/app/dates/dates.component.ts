import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatesService } from '../dates.service';
import { SeoService } from '../seo.service';
import { TAX_YEARS, TaxYear, currentTaxYear } from '../tax-rules';

@Component({
  selector: 'app-dates',
  templateUrl: './dates.component.html',
  styleUrl: './dates.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
})
export class DatesComponent {
  private readonly seo = inject(SeoService);
  readonly dates = inject(DatesService);

  readonly activeTab = signal<'holidays' | 'fiscal'>('holidays');
  readonly years = TAX_YEARS;
  readonly year = signal<TaxYear>(currentTaxYear());
  readonly calendar = computed(() => this.dates.calendar(this.year()));
  readonly holidayGroups = computed(() => this.dates.groupByMonth(this.calendar().holidays));
  readonly fiscalGroups = computed(() => this.dates.groupByMonth(this.calendar().fiscalDates));

  constructor() {
    const year = this.year();
    this.seo.apply({
      title: `Feriados e Datas Fiscais Portugal ${year} | WorkSmart`,
      description:
        `Feriados nacionais e datas fiscais de Portugal em ${year}: prazos de IRS, IVA e IRC para recibos verdes e empresas.`,
      path: '/',
    });
  }

  setYear(year: TaxYear): void {
    this.year.set(year);
  }

  setTab(tab: 'holidays' | 'fiscal'): void {
    this.activeTab.set(tab);
  }
}
