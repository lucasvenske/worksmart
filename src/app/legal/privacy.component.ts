import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SeoService } from '../seo.service';

@Component({
  selector: 'app-privacy',
  templateUrl: './privacy.component.html',
  styleUrl: './legal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyComponent {
  private readonly seo = inject(SeoService);

  constructor() {
    this.seo.apply({
      title: 'Política de Privacidade | WorkSmart',
      description:
        'Como o WorkSmart trata os dados pessoais dos utilizadores, ao abrigo do RGPD e da legislação portuguesa.',
      path: '/privacidade/',
    });
  }
}
