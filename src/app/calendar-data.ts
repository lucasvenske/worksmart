import { TaxYear } from './tax-rules';

export interface DateEntry {
  date: Date;
  title: string;
  description: string;
  category: string;
}

export interface YearCalendar {
  /** A Agenda Fiscal da AT ainda não foi publicada: datas calculadas a partir dos prazos legais. */
  provisional: boolean;
  holidays: DateEntry[];
  fiscalDates: DateEntry[];
}

// Prazos que caem em fim de semana ou feriado já estão transferidos para o dia útil seguinte.

// Fonte: Agenda Fiscal da AT — resumos anuais de obrigações declarativas e de pagamento de 2026.
const CALENDAR_2026: YearCalendar = {
  provisional: false,
  holidays: [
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
  ],
  fiscalDates: [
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
  ],
};

// Prazos gerais dos códigos fiscais. Rever quando a AT publicar a agenda ou prorrogar prazos.
const CALENDAR_2027: YearCalendar = {
  provisional: true,
  holidays: [
    { date: new Date(2027, 0, 1),   title: 'Ano Novo',                         description: 'Feriado nacional', category: 'holiday' },
    { date: new Date(2027, 2, 26),  title: 'Sexta-feira Santa',                description: 'Feriado religioso móvel', category: 'holiday' },
    { date: new Date(2027, 2, 28),  title: 'Páscoa',                           description: 'Feriado religioso móvel', category: 'holiday' },
    { date: new Date(2027, 3, 25),  title: 'Dia da Liberdade',                 description: 'Revolução dos Cravos, 1974', category: 'holiday' },
    { date: new Date(2027, 4, 1),   title: 'Dia do Trabalhador',               description: 'Feriado nacional', category: 'holiday' },
    { date: new Date(2027, 4, 27),  title: 'Corpo de Deus',                    description: 'Feriado religioso móvel', category: 'holiday' },
    { date: new Date(2027, 5, 10),  title: 'Dia de Portugal',                  description: 'Dia de Camões e das Comunidades Portuguesas', category: 'holiday' },
    { date: new Date(2027, 7, 15),  title: 'Assunção de Nossa Senhora',        description: 'Feriado religioso', category: 'holiday' },
    { date: new Date(2027, 9, 5),   title: 'Implantação da República',         description: 'Proclamação da República, 1910', category: 'holiday' },
    { date: new Date(2027, 10, 1),  title: 'Dia de Todos os Santos',           description: 'Feriado religioso', category: 'holiday' },
    { date: new Date(2027, 11, 1),  title: 'Restauração da Independência',     description: 'Independência de Espanha, 1640', category: 'holiday' },
    { date: new Date(2027, 11, 8),  title: 'Imaculada Conceição',              description: 'Feriado religioso', category: 'holiday' },
    { date: new Date(2027, 11, 25), title: 'Natal',                            description: 'Feriado religioso', category: 'holiday' },
  ],
  fiscalDates: [
    // IRS
    { date: new Date(2027, 1, 15),  title: 'Comunicação de Arrendamento',      description: 'Prazo para comunicar às Finanças os contratos de arrendamento de longa duração (elementos do contrato ou cessação)', category: 'fiscal' },
    { date: new Date(2027, 2, 1),   title: 'Validação de Despesas IRS',        description: 'Prazo para validar faturas no e-fatura e atualizar os dados do agregado familiar', category: 'fiscal' },
    { date: new Date(2027, 2, 31),  title: 'Consignação de 1% do IRS',         description: 'Último dia para escolher previamente a entidade à qual consignar 1% do IRS e/ou o benefício do IVA', category: 'fiscal' },
    { date: new Date(2027, 5, 30),  title: 'Entrega da Declaração IRS',        description: 'Fim do prazo de entrega da declaração de IRS (Modelo 3), iniciado a 1 de abril — exclusivamente online', category: 'fiscal' },
    { date: new Date(2027, 6, 20),  title: 'IRS por Conta — 1.ª Prestação',    description: 'Pagamento por conta do IRS para trabalhadores independentes — 1.ª prestação', category: 'fiscal' },
    { date: new Date(2027, 6, 31),  title: 'Liquidação IRS pela AT',           description: 'Prazo para a AT emitir a nota de liquidação do IRS', category: 'fiscal' },
    { date: new Date(2027, 7, 31),  title: 'Pagamento / Reembolso IRS',        description: 'Prazo de pagamento do IRS ou emissão de reembolso pela AT', category: 'fiscal' },
    { date: new Date(2027, 8, 20),  title: 'IRS por Conta — 2.ª Prestação',    description: 'Pagamento por conta do IRS para trabalhadores independentes — 2.ª prestação', category: 'fiscal' },
    { date: new Date(2027, 11, 20), title: 'IRS por Conta — 3.ª Prestação',    description: 'Pagamento por conta do IRS para trabalhadores independentes — 3.ª prestação', category: 'fiscal' },
    // IRC
    { date: new Date(2027, 4, 31),  title: 'IRC — Modelo 22 e Pagamento',      description: 'Entrega do Modelo 22 e pagamento final do IRC de 2026', category: 'fiscal' },
    { date: new Date(2027, 6, 15),  title: 'IES',                              description: 'Prazo para entrega da Informação Empresarial Simplificada', category: 'fiscal' },
    { date: new Date(2027, 7, 2),   title: 'IRC por Conta — 1.ª Prestação',    description: 'Pagamento por conta do IRC — 1.ª prestação (31 de julho é sábado)', category: 'fiscal' },
    { date: new Date(2027, 8, 30),  title: 'IRC por Conta — 2.ª Prestação',    description: 'Pagamento por conta do IRC — 2.ª prestação', category: 'fiscal' },
    { date: new Date(2027, 11, 15), title: 'IRC por Conta — 3.ª Prestação',    description: 'Pagamento por conta do IRC — 3.ª prestação', category: 'fiscal' },
    // IVA Trimestral
    { date: new Date(2027, 1, 22),  title: 'IVA Trimestral — Q4 2026',         description: 'Entrega da declaração periódica de IVA — 4.º trimestre de 2026. Pagamento até 25/02', category: 'fiscal' },
    { date: new Date(2027, 4, 20),  title: 'IVA Trimestral — Q1 2027',         description: 'Entrega da declaração periódica de IVA — 1.º trimestre de 2027. Pagamento até 25/05', category: 'fiscal' },
    { date: new Date(2027, 8, 20),  title: 'IVA Trimestral — Q2 2027',         description: 'Entrega da declaração periódica de IVA — 2.º trimestre de 2027. Pagamento até 27/09', category: 'fiscal' },
    { date: new Date(2027, 10, 22), title: 'IVA Trimestral — Q3 2027',         description: 'Entrega da declaração periódica de IVA — 3.º trimestre de 2027. Pagamento até 25/11', category: 'fiscal' },
    // IMI / AIMI (Art. 120.º CIMI)
    { date: new Date(2027, 4, 31),  title: 'IMI — 1.ª Prestação',              description: 'Pagamento do IMI: prestação única (até €100) ou 1.ª prestação (mais de €100)', category: 'fiscal' },
    { date: new Date(2027, 7, 31),  title: 'IMI — 2.ª Prestação',              description: 'Pagamento do IMI — 2.ª de três prestações (só para IMI superior a €500)', category: 'fiscal' },
    { date: new Date(2027, 8, 30),  title: 'AIMI',                             description: 'Pagamento do Adicional ao IMI (AIMI)', category: 'fiscal' },
    { date: new Date(2027, 10, 30), title: 'IMI — Última Prestação',           description: 'Pagamento do IMI — 2.ª prestação (mais de €100 e até €500) ou 3.ª prestação (mais de €500)', category: 'fiscal' },
    // Fecho
    { date: new Date(2027, 11, 31), title: 'Fecho do Ano Fiscal',              description: 'Encerramento do exercício fiscal 2027', category: 'fiscal' },
  ],
};

export const CALENDARS: Record<TaxYear, YearCalendar> = {
  2026: CALENDAR_2026,
  2027: CALENDAR_2027,
};
