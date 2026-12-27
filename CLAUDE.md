# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

WorkSmart (https://worksmart.pt) is a Portuguese-language site with a calendar of public holidays and tax deadlines and a calculator that compares an employment contract with working B2B (Lda. or ENI). All user-facing text is in European Portuguese (pt-PT).

**Work plan:** `PLANO.md` in the repo root lists the tasks, their status, the working rules and the reference results used to check the calculator. It is a local, git-ignored file, so it may be missing in a fresh clone or worktree.

## Commands

```bash
npm start          # dev server at http://localhost:4200
npm run build      # production build; static site in dist/portugal-dates/browser
npm run watch      # incremental dev build
```

- There are no automated tests. `npm test` fails because `angular.json` has no `test` target. Check calculator changes against the reference results in `PLANO.md`.
- The build output is fully static (`outputMode: "static"`), so `dist/portugal-dates/server` is empty and the `serve:ssr:portugal-dates` script does not work. `src/server.ts` is only used by the Angular CLI (dev server and build).
- Angular schematics skip test files by default (`skipTests: true`).

## Architecture

Angular 21 app with standalone components, signals and lazy-loaded routes. `src/app/app.ts` is the shell (header, navigation, `<router-outlet>`, footer).

| Route | Component |
|---|---|
| `/` | `dates/dates.component.ts`: holidays and tax deadlines |
| `/calculadora` | `calculator/calculator.component.ts`: contract vs. B2B calculator, with `lead-form/` below the results |
| `/privacidade` | `legal/privacy.component.ts` |
| `/termos` | `legal/terms.component.ts` |

All four are prerendered at build time and hydrated in the browser (`withEventReplay()`).

**Adding a route** takes four changes: `app.routes.ts`, `app.routes.server.ts` (`RenderMode.Prerender`), `public/sitemap.xml`, and a `SeoService.apply()` call in the component's constructor.

**URLs end with a slash** (`/calculadora/`), which is the form the host redirects to. Keep it in `SeoService.apply()` paths, the sitemap and JSON-LD. `TrailingSlashPathLocationStrategy` in `app.config.ts` adds it to `routerLink` URLs.

`public/404.html` is a standalone static page, outside Angular. The host only shows it once `not_found_handling` is set to `404-page`.

**Prerendering:** component code also runs in Node during the build. Guard browser APIs with `isPlatformBrowser`, as the ECharts charts and the lead form do.

### Where the data lives

- `tax-rules.ts`: `TAX_YEARS`, and `TAX_RULES` with the values that change by year (IRS brackets, solidarity threshold, IAS, existence minimum, IRC, meal allowance, VAT exemption limit). Also holds the constants shared by all years (VAT, social security and derrama rates, estimated tax credits) and the IRS functions (`annualIRS`, `incomeTax`, `existenceAllowance`...).
- `calendar-data.ts`: `CALENDARS`, with `holidays` and `fiscalDates` for each year. Deadlines that fall on a weekend or holiday are already moved to the next working day.
- `calculator/eni.ts`: `calcEni()`, the simplified regime for sole traders, with its coefficients and social security rates. These constants apply to every year.
- `calculator/calculator.component.ts`: `calcEmployment()` (contract) and `calcB2B()` (Lda., with fiscal transparency or with IRC and dividends). `calcB2BEni()` adapts the `calcEni()` result to the same `B2BResult` shape.

`calcB2B()` and the notes in `calculator.component.html` contain some literal rates (for example the 28% dividend tax and the 0.75 IRC coefficient). When a rate changes, search the template too. The example table below the results is calculated (`calcExample()`), but the text around it draws conclusions from it, so reread that text when rules or years change.

`dates.service.ts` has no data of its own: it groups entries by month, formats dates and compares them with today. `isNext()` looks at holidays and tax deadlines of all years together, so only the single soonest date is highlighted.

### Tax years

Both tools have a year picker that starts at `currentTaxYear()`: the current year, limited to the years in `TAX_YEARS`. Page titles, descriptions and the prerendered HTML use the year of the **build**, so the site has to be rebuilt and published after each 1 January.

`provisional: true` means that some values still await official publication. The flag exists separately in each year of `TAX_RULES` (shows a warning in the calculator) and of `CALENDARS` (shows a warning on the tax deadlines tab). Set it to `false` only when everything that entry covers has been confirmed in an official source (Diário da República, Portal das Finanças). `eni.ts` has no flag, so its constants must be checked as well.

To add a year:

1. Add it to `TAX_YEARS`. TypeScript then requires an entry in both `TAX_RULES` and `CALENDARS`.
2. Fill in `TAX_RULES[year]`, with `irsSource` naming the law that sets the IRS brackets (it is shown in the calculator notes).
3. Add the calendar for the year in `calendar-data.ts`.
4. Check whether the shared constants in `tax-rules.ts`, `eni.ts` and `calcB2B()` still hold. If one changes, move it into `TaxRules` so that earlier years keep their results.
5. Keep `provisional: true` in both files until confirmed.

### SEO, analytics and leads

- `public/sitemap.xml` has a `lastmod` per page: update it when the page's content changes.
- `seo.service.ts` sets the title, description, Open Graph tags, canonical link and JSON-LD.
- Google Analytics is loaded in `src/index.html`.
- `lead-form/` sends requests to Web3Forms, which emails them to the site owner. Submitting the form locally sends a real email. A successful submission triggers the `lead_submit` Analytics event.

## Publishing

The site is served as static files by the Cloudflare Worker `worksmart`. Publishing is manual, and merging to `main` does **not** publish anything:

1. Run `npm run build`.
2. Zip the contents of `dist/portugal-dates/browser`, with `index.html` at the root of the zip.
3. In Cloudflare, go to Workers & Pages → `worksmart` → New deployment and upload the zip.

Publish only with the owner's authorization.

## Angular conventions (from best-practices.md)

- `standalone: true` must **not** be set — it is the default in Angular 20+
- Use `signal()` for component state, `computed()` for derived state; do **not** use class properties + `ngOnInit` for this
- Always set `changeDetection: ChangeDetectionStrategy.OnPush`
- Use `inject()` instead of constructor injection
- No `ngClass` / `ngStyle` — use `[class.*]` / `[style.*]` bindings
- Use `@if` / `@for` / `@switch`, not `*ngIf` / `*ngFor` / `*ngSwitch`
- Do not write arrow functions in templates; do not assume `new Date()` is available in templates

## Formatting

Prettier settings are in `package.json`: 100-char print width, single quotes, Angular HTML parser for `.html` files. Prettier itself is not a project dependency.
