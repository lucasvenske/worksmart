import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./dates/dates.component').then(m => m.DatesComponent),
  },
  {
    path: 'calculadora',
    loadComponent: () => import('./calculator/calculator.component').then(m => m.CalculatorComponent),
  },
];
