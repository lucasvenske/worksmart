import { Injectable } from '@angular/core';
import { CALENDARS, DateEntry, YearCalendar } from './calendar-data';
import { TAX_YEARS, TaxYear } from './tax-rules';

export interface DateGroup {
  month: string;
  monthIndex: number;
  entries: DateEntry[];
}

@Injectable({ providedIn: 'root' })
export class DatesService {
  private readonly allDates = TAX_YEARS.flatMap((year) => [
    ...CALENDARS[year].holidays,
    ...CALENDARS[year].fiscalDates,
  ]).map((entry) => entry.date);

  calendar(year: TaxYear): YearCalendar {
    return CALENDARS[year];
  }

  groupByMonth(entries: DateEntry[]): DateGroup[] {
    const months = [
      'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
      'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'
    ];
    const map = new Map<number, DateEntry[]>();
    for (const entry of entries) {
      const m = entry.date.getMonth();
      if (!map.has(m)) map.set(m, []);
      map.get(m)!.push(entry);
    }
    return [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([idx, items]) => ({
        month: months[idx],
        monthIndex: idx,
        entries: items.sort((a, b) => a.date.getTime() - b.date.getTime())
      }));
  }

  isPast(date: Date): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  }

  isToday(date: Date): boolean {
    const today = new Date();
    return date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate();
  }

  isNext(date: Date): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const all = this.allDates
      .filter(d => d >= today)
      .sort((a, b) => a.getTime() - b.getTime());
    if (all.length === 0) return false;
    const next = all[0];
    return date.getTime() === next.getTime();
  }

  formatDate(date: Date): string {
    return date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'long' });
  }

  formatDayOfWeek(date: Date): string {
    return date.toLocaleDateString('pt-PT', { weekday: 'long' });
  }

  daysUntil(date: Date): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = date.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
}
