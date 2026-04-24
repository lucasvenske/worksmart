import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { DatesService } from '../dates.service';

@Component({
  selector: 'app-dates',
  templateUrl: './dates.component.html',
  styleUrl: './dates.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatesComponent {
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);
  readonly dates = inject(DatesService);

  readonly activeTab = signal<'holidays' | 'fiscal'>('holidays');
  readonly holidayGroups = computed(() => this.dates.groupByMonth(this.dates.holidays));
  readonly fiscalGroups = computed(() => this.dates.groupByMonth(this.dates.fiscalDates));

  constructor() {
    this.title.setTitle('Feriados e Datas Fiscais Portugal 2026 | WorkSmart');
    this.meta.updateTag({
      name: 'description',
      content:
        'Calendário completo de feriados nacionais e datas fiscais importantes em Portugal para 2026. IRS, IRC, IVA e feriados oficiais.',
    });
  }

  setTab(tab: 'holidays' | 'fiscal'): void {
    this.activeTab.set(tab);
  }
}
