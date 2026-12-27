import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SeoService } from '../seo.service';

@Component({
  selector: 'app-terms',
  templateUrl: './terms.component.html',
  styleUrl: './legal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TermsComponent {
  private readonly seo = inject(SeoService);

  constructor() {
    this.seo.apply({
      title: 'Termos de Utilização | WorkSmart',
      description:
        'Termos de utilização do WorkSmart — ferramenta gratuita de informação fiscal e calculadora B2B vs contrato em Portugal.',
      path: '/termos/',
    });
  }
}
