import { Injectable } from '@angular/core';

export interface DateEntry {
  date: Date;
  title: string;
  description: string;
  category: string;
}

export interface DateGroup {
  month: string;
  monthIndex: number;
  entries: DateEntry[];
}

@Injectable({ providedIn: 'root' })
export class DatesService {
  readonly year = 2026;

  readonly holidays: DateEntry[] = [
    { date: new Date(2026, 0, 1),   title: 'Ano Novo',                     description: 'Feriado nacional',                                        category: 'holiday' },
    { date: new Date(2026, 3, 3),   title: 'Sexta-feira Santa',            description: 'Feriado religioso móvel',                                 category: 'holiday' },
    { date: new Date(2026, 3, 5),   title: 'Páscoa',                       description: 'Feriado religioso móvel',                                 category: 'holiday' },
    { date: new Date(2026, 3, 25),  title: 'Dia da Liberdade',             description: 'Revolução dos Cravos, 1974',                              category: 'holiday' },
    { date: new Date(2026, 4, 1),   title: 'Dia do Trabalhador',           description: 'Feriado nacional',                                        category: 'holiday' },
    { date: new Date(2026, 5, 4),   title: 'Corpo de Deus',                description: 'Feriado religioso móvel',                                 category: 'holiday' },
    { date: new Date(2026, 5, 10),  title: 'Dia de Portugal',              description: 'Dia de Camões e das Comunidades Portuguesas',             category: 'holiday' },
    { date: new Date(2026, 7, 15),  title: 'Assunção de Nossa Senhora',    description: 'Feriado religioso',                                       category: 'holiday' },
    { date: new Date(2026, 9, 5),   title: 'Implantação da República',     description: 'Proclamação da República, 1910',                         category: 'holiday' },
    { date: new Date(2026, 10, 1),  title: 'Dia de Todos os Santos',       description: 'Feriado religioso',                                       category: 'holiday' },
    { date: new Date(2026, 11, 1),  title: 'Restauração da Independência', description: 'Independência de Espanha, 1640',                         category: 'holiday' },
    { date: new Date(2026, 11, 8),  title: 'Imaculada Conceição',          description: 'Feriado religioso',                                       category: 'holiday' },
    { date: new Date(2026, 11, 25), title: 'Natal',                        description: 'Feriado religioso',                                       category: 'holiday' },
  ];

  // Fonte: Agenda Fiscal da AT — resumos anuais de obrigações declarativas e de pagamento de 2026.
  // Prazos que caem em fim de semana ou feriado já estão transferidos para o dia útil seguinte.
  readonly fiscalDates: DateEntry[] = [
    // IRS
    { date: new Date(2026, 1, 16),  title: 'Comunicação de Arrendamento',      description: 'Prazo para comunicar às Finanças os contratos de arrendamento de longa duração (elementos do contrato ou cessação)', category: 'fiscal' },
    { date: new Date(2026, 2, 2),   title: 'Validação de Despesas IRS',        description: 'Prazo para validar faturas no e-fatura e atualizar os dados do agregado familiar', category: 'fiscal' },
    { date: new Date(2026, 2, 31),  title: 'Consignação de 1% do IRS',         description: 'Último dia para escolher previamente a entidade à qual consignar 1% do IRS e/ou o benefício do IVA', category: 'fiscal' },
    { date: new Date(2026, 5, 30),  title: 'Entrega da Declaração IRS',        description: 'Fim do prazo de entrega da declaração de IRS (Modelo 3), iniciado a 1 de abril — exclusivamente online', category: 'fiscal' },
    { date: new Date(2026, 6, 20),  title: 'IRS por Conta — 1.ª Prestação',    description: 'Pagamento por conta do IRS para trabalhadores independentes — 1.ª prestação', category: 'fiscal' },
    { date: new Date(2026, 6, 31),  title: 'Liquidação IRS pela AT',           description: 'Prazo para a AT emitir a nota de liquidação do IRS', category: 'fiscal' },
    { date: new Date(2026, 7, 31),  title: 'Pagamento / Reembolso IRS',        description: 'Prazo de pagamento do IRS ou emissão de reembolso pela AT', category: 'fiscal' },
    { date: new Date(2026, 8, 21),  title: 'IRS por Conta — 2.ª Prestação',    description: 'Pagamento por conta do IRS para trabalhadores independentes — 2.ª prestação', category: 'fiscal' },
    { date: new Date(2026, 11, 24), title: 'IRS por Conta — 3.ª Prestação',    description: 'Pagamento por conta do IRS para trabalhadores independentes — 3.ª prestação. Prazo de 21/12 alargado sem penalizações (Despacho n.º 151/2026-XXV)', category: 'fiscal' },
    // IRC
    { date: new Date(2026, 5, 30),  title: 'IRC — Modelo 22 e Pagamento',      description: 'Entrega do Modelo 22 e pagamento final do IRC de 2025. Prazo de 31/05 prorrogado (Despacho n.º 81/2026-XXV)', category: 'fiscal' },
    { date: new Date(2026, 6, 15),  title: 'IES',                              description: 'Prazo para entrega da Informação Empresarial Simplificada', category: 'fiscal' },
    { date: new Date(2026, 6, 31),  title: 'IRC por Conta — 1.ª Prestação',    description: 'Pagamento por conta do IRC — 1.ª prestação', category: 'fiscal' },
    { date: new Date(2026, 8, 30),  title: 'IRC por Conta — 2.ª Prestação',    description: 'Pagamento por conta do IRC — 2.ª prestação', category: 'fiscal' },
    { date: new Date(2026, 11, 15), title: 'IRC por Conta — 3.ª Prestação',    description: 'Pagamento por conta do IRC — 3.ª prestação', category: 'fiscal' },
    // IVA Trimestral
    { date: new Date(2026, 1, 20),  title: 'IVA Trimestral — Q4 2025',         description: 'Entrega da declaração periódica de IVA — 4.º trimestre de 2025. Pagamento até 25/02', category: 'fiscal' },
    { date: new Date(2026, 4, 20),  title: 'IVA Trimestral — Q1 2026',         description: 'Entrega da declaração periódica de IVA — 1.º trimestre de 2026. Pagamento até 25/05', category: 'fiscal' },
    { date: new Date(2026, 8, 21),  title: 'IVA Trimestral — Q2 2026',         description: 'Entrega da declaração periódica de IVA — 2.º trimestre de 2026. Pagamento até 25/09', category: 'fiscal' },
    { date: new Date(2026, 10, 20), title: 'IVA Trimestral — Q3 2026',         description: 'Entrega da declaração periódica de IVA — 3.º trimestre de 2026. Pagamento até 25/11', category: 'fiscal' },
    // IMI / AIMI (Art. 120.º CIMI)
    { date: new Date(2026, 5, 1),   title: 'IMI — 1.ª Prestação',              description: 'Pagamento do IMI: prestação única (até €100) ou 1.ª prestação (mais de €100)', category: 'fiscal' },
    { date: new Date(2026, 7, 31),  title: 'IMI — 2.ª Prestação',              description: 'Pagamento do IMI — 2.ª de três prestações (só para IMI superior a €500)', category: 'fiscal' },
    { date: new Date(2026, 8, 30),  title: 'AIMI',                             description: 'Pagamento do Adicional ao IMI (AIMI)', category: 'fiscal' },
    { date: new Date(2026, 10, 30), title: 'IMI — Última Prestação',           description: 'Pagamento do IMI — 2.ª prestação (mais de €100 e até €500) ou 3.ª prestação (mais de €500)', category: 'fiscal' },
    // Fecho
    { date: new Date(2026, 11, 31), title: 'Fecho do Ano Fiscal',              description: 'Encerramento do exercício fiscal 2026', category: 'fiscal' },
  ];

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
    const all = [...this.holidays, ...this.fiscalDates]
      .map(e => e.date)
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
