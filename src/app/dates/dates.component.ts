import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatesService } from '../dates.service';
import { SeoService } from '../seo.service';
import { TAX_YEARS, TaxYear, currentTaxYear } from '../tax-rules';

// Data local: toISOString() converte para UTC e recua um dia no horário de verão.
function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

@Component({
  selector: 'app-dates',
  templateUrl: './dates.component.html',
  styleUrl: './dates.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
        `Calendário completo de feriados nacionais e datas fiscais importantes em Portugal para ${year}. IRS, IRC, IVA e feriados oficiais.`,
      path: '/',
    });
    this.seo.setJsonLd('dates-events', {
      '@context': 'https://schema.org',
      '@graph': [
        ...this.calendar().holidays.map((h) => ({
          '@type': 'Event',
          name: h.title,
          description: h.description,
          startDate: isoDate(h.date),
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          eventStatus: 'https://schema.org/EventScheduled',
          location: { '@type': 'Country', name: 'Portugal' },
        })),
      ],
    });
  }

  setYear(year: TaxYear): void {
    this.year.set(year);
  }

  setTab(tab: 'holidays' | 'fiscal'): void {
    this.activeTab.set(tab);
  }
}
