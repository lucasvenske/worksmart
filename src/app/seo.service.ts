import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

const SITE_URL = 'https://worksmart.pt';

export interface SeoConfig {
  title: string;
  description: string;
  path: string;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly titleSvc = inject(Title);
  private readonly metaSvc = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  apply({ title, description, path }: SeoConfig): void {
    const url = SITE_URL + (path.startsWith('/') ? path : '/' + path);

    this.titleSvc.setTitle(title);
    this.metaSvc.updateTag({ name: 'description', content: description });
    this.metaSvc.updateTag({ property: 'og:title', content: title });
    this.metaSvc.updateTag({ property: 'og:description', content: description });
    this.metaSvc.updateTag({ property: 'og:url', content: url });
    this.metaSvc.updateTag({ name: 'twitter:title', content: title });
    this.metaSvc.updateTag({ name: 'twitter:description', content: description });

    const head = this.doc.head;
    let canonical = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.doc.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      head.appendChild(canonical);
    }
    canonical.setAttribute('href', url);
  }

  setJsonLd(id: string, data: unknown): void {
    const head = this.doc.head;
    let script = head.querySelector<HTMLScriptElement>(`script[data-ld="${id}"]`);
    if (!script) {
      script = this.doc.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-ld', id);
      head.appendChild(script);
    }
    script.textContent = JSON.stringify(data);
  }
}
