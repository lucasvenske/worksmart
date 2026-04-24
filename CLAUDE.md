# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start          # dev server at http://localhost:4200
npm run build      # production build (outputs to dist/)
npm run watch      # incremental dev build
npm test           # run unit tests via Karma
node dist/portugal-dates/server/server.mjs  # run SSR server after build
```

The project uses Angular CLI (`ng`) — all schematics skip test generation by default (`skipTests: true`).

## Architecture

Single-page Angular 21 app with SSR (Angular Universal + Express). No routing — one root component.

**Data layer** — `src/app/dates.service.ts` (`DatesService`, `providedIn: 'root'`):
- Hard-coded arrays `holidays` and `fiscalDates` (both typed `DateEntry[]`) for the year 2026.
- `groupByMonth()` groups either array into `DateGroup[]` sorted chronologically.
- `isPast()`, `isToday()`, `isNext()`, `daysUntil()`, `formatDate()`, `formatDayOfWeek()` — all computed against `new Date()` at call time (no signals/state).
- `isNext()` scans *both* `holidays` and `fiscalDates` combined to find the single soonest upcoming date across both tabs.

**Presentation layer** — `src/app/app.ts` (`App` component):
- Injects `DatesService` and calls `groupByMonth()` once in `ngOnInit`, storing results in `holidayGroups` / `fiscalGroups`.
- `activeTab: 'holidays' | 'fiscal'` drives tab visibility via `[class.hidden]`.
- Template (`app.html`) uses Angular 17+ `@for` / `@if` control flow syntax (not `*ngFor`/`*ngIf`).
- Styles in `app.scss`; global styles in `src/styles.scss`.

**SSR** — `src/server.ts` bootstraps Express; `src/app/app.config.server.ts` merges server-side providers. Client hydration uses `withEventReplay()`.

## Angular conventions (from best-practices.md)

- `standalone: true` must **not** be set — it is the default in Angular 20+
- Use `signal()` for component state, `computed()` for derived state; do **not** use class properties + `ngOnInit` for this
- Always set `changeDetection: ChangeDetectionStrategy.OnPush`
- Use `inject()` instead of constructor injection
- No `ngClass` / `ngStyle` — use `[class.*]` / `[style.*]` bindings
- Do not write arrow functions in templates; do not assume `new Date()` is available in templates

## Formatting

Prettier is configured in `package.json`: 100-char print width, single quotes, Angular HTML parser for `.html` files.
