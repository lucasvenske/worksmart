import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatesService } from '../dates.service';
import { SeoService } from '../seo.service';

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
  readonly holidayGroups = computed(() => this.dates.groupByMonth(this.dates.holidays));
  readonly fiscalGroups = computed(() => this.dates.groupByMonth(this.dates.fiscalDates));

  constructor() {
    this.seo.apply({
      title: 'Feriados e Datas Fiscais Portugal 2026 | WorkSmart',
      description:
        'Calendário completo de feriados nacionais e datas fiscais importantes em Portugal para 2026. IRS, IRC, IVA e feriados oficiais.',
      path: '/',
    });
    this.seo.setJsonLd('dates-events', {
      '@context': 'https://schema.org',
      '@graph': [
        ...this.dates.holidays.map((h) => ({
          '@type': 'Event',
          name: h.title,
          description: h.description,
          startDate: h.date.toISOString().slice(0, 10),
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          eventStatus: 'https://schema.org/EventScheduled',
          location: { '@type': 'Country', name: 'Portugal' },
        })),
      ],
    });
  }

  setTab(tab: 'holidays' | 'fiscal'): void {
    this.activeTab.set(tab);
  }
}
