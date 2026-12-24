import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

// Replace with your Web3Forms access key (https://web3forms.com).
// Submissions are emailed to the address that owns this key.
const WEB3FORMS_ACCESS_KEY = 'e957db5d-b88a-4516-81e3-c91a4f547a8d';
const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';

type Status = 'idle' | 'submitting' | 'success' | 'error';
type Situation = 'cltc' | 'b2b' | 'undecided';

@Component({
  selector: 'app-lead-form',
  templateUrl: './lead-form.component.html',
  styleUrl: './lead-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
})
export class LeadFormComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // Simulation context passed in from the calculator.
  readonly monthlyDiff = input<number>(0);
  readonly breakEvenMonth = input<number | null>(null);
  readonly annualEmployment = input<number>(0);
  readonly annualB2BPersonal = input<number>(0);
  readonly monthlyGross = input<number>(0);
  readonly monthlyRevenue = input<number>(0);

  readonly nome = signal('');
  readonly email = signal('');
  readonly situacao = signal<Situation>('undecided');
  readonly mensagem = signal('');
  readonly consent = signal(false);

  readonly status = signal<Status>('idle');
  readonly errorMsg = signal<string>('');

  readonly canSubmit = computed(
    () =>
      this.nome().trim().length >= 2 &&
      /^\S+@\S+\.\S+$/.test(this.email().trim()) &&
      this.consent() &&
      this.status() !== 'submitting',
  );

  readonly recommendation = computed<'b2b' | 'cltc' | 'neutral'>(() => {
    const diff = this.monthlyDiff();
    if (diff > 200) return 'b2b';
    if (diff < -200) return 'cltc';
    return 'neutral';
  });

  setNome(e: Event): void {
    this.nome.set((e.target as HTMLInputElement).value);
  }

  setEmail(e: Event): void {
    this.email.set((e.target as HTMLInputElement).value);
  }

  setSituacao(value: Situation): void {
    this.situacao.set(value);
  }

  setMensagem(e: Event): void {
    this.mensagem.set((e.target as HTMLTextAreaElement).value);
  }

  setConsent(e: Event): void {
    this.consent.set((e.target as HTMLInputElement).checked);
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSubmit() || !this.isBrowser) return;

    this.status.set('submitting');
    this.errorMsg.set('');

    const fmtEur = (v: number) => `€${Math.round(v).toLocaleString('pt-PT')}`;
    const situacaoLabel: Record<Situation, string> = {
      cltc: 'Contrato sem termo (por conta de outrem)',
      b2b: 'Já trabalho em B2B',
      undecided: 'A decidir entre os dois',
    };

    const payload = {
      access_key: WEB3FORMS_ACCESS_KEY,
      subject: `Novo lead WorkSmart — ${this.nome()}`,
      from_name: 'WorkSmart',
      nome: this.nome().trim(),
      email: this.email().trim(),
      situacao: situacaoLabel[this.situacao()],
      mensagem: this.mensagem().trim() || '—',
      'Salário bruto / mês': fmtEur(this.monthlyGross()),
      'Faturação B2B / mês': fmtEur(this.monthlyRevenue()),
      'Diferença mensal': fmtEur(this.monthlyDiff()),
      'Break-even (meses)':
        this.breakEvenMonth() === null ? 'Não compensa' : String(this.breakEvenMonth()),
      'Líquido anual contrato': fmtEur(this.annualEmployment()),
      'Líquido anual B2B (pessoal)': fmtEur(this.annualB2BPersonal()),
      botcheck: '',
    };

    try {
      const res = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.message ?? `HTTP ${res.status}`);
      }
      this.status.set('success');
      this.trackEvent();
    } catch (err) {
      this.status.set('error');
      this.errorMsg.set(err instanceof Error ? err.message : 'Erro desconhecido');
    }
  }

  private trackEvent(): void {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    w.gtag?.('event', 'lead_submit', {
      situacao: this.situacao(),
      recommendation: this.recommendation(),
      monthly_diff: Math.round(this.monthlyDiff()),
    });
  }
}
