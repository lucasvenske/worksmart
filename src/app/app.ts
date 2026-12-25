import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SeoService } from './seo.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
})
export class App {
  private readonly seo = inject(SeoService);

  constructor() {
    this.seo.setJsonLd('site-org', {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': 'https://worksmart.pt/#org',
          name: 'WorkSmart',
          url: 'https://worksmart.pt/',
          logo: 'https://worksmart.pt/og-image.png',
        },
        {
          '@type': 'WebSite',
          '@id': 'https://worksmart.pt/#website',
          url: 'https://worksmart.pt/',
          name: 'WorkSmart',
          inLanguage: 'pt-PT',
          publisher: { '@id': 'https://worksmart.pt/#org' },
        },
      ],
    });
  }
}
