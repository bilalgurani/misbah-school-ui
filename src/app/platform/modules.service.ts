import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PlatformModule {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
}

/** Which URL prefixes belong to which optional module, so a switched-off module's pages can't be opened by typing the link. */
export const MODULE_ROUTES: { prefix: string; module: string }[] = [
  { prefix: '/fees', module: 'fees' },
  { prefix: '/financials', module: 'accounts' },
  { prefix: '/payroll', module: 'payroll' },
  { prefix: '/leave', module: 'leave' },
  { prefix: '/timetable', module: 'timetable' },
  { prefix: '/exams', module: 'exams' },
  { prefix: '/progress', module: 'progress' },
  { prefix: '/teacher-attendance', module: 'teacher_attendance' },
  { prefix: '/admission', module: 'admission' },
  { prefix: '/front-desk', module: 'front_desk' },
  { prefix: '/stock', module: 'stock' },
];

export function moduleForPath(path: string): string | null {
  const clean = path.split('?')[0].split('#')[0];
  return MODULE_ROUTES.find(r => clean === r.prefix || clean.startsWith(r.prefix + '/'))?.module ?? null;
}

/**
 * Optional modules the school's plan has switched off, and whether the signed-in user is the platform owner.
 * If the check fails, every module stays visible; the server still refuses disabled modules either way.
 */
@Injectable({ providedIn: 'root' })
export class ModulesService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}`;

  private disabled = signal<string[]>([]);
  readonly superAdmin = signal(false);
  readonly loaded = signal(false);
  readonly disabledKeys = computed(() => this.disabled());

  private pending: Observable<boolean> | null = null;

  isOn(module?: string | null): boolean {
    return !module || !this.disabled().includes(module);
  }

  /** Reads the switches from the server. */
  refresh(): Observable<boolean> {
    return this.http.get<{ superAdmin: boolean; disabled: string[] }>(`${this.base}/modules/me`).pipe(
      tap(r => {
        this.disabled.set(r.disabled ?? []);
        this.superAdmin.set(!!r.superAdmin);
        this.loaded.set(true);
      }),
      map(() => true),
      catchError(() => {
        this.loaded.set(true);
        return of(false);
      }),
    );
  }

  /** Used by route guards: loads once, then answers from memory. */
  ensureLoaded(): Observable<boolean> {
    if (this.loaded()) return of(true);
    this.pending ??= this.refresh().pipe(tap(() => (this.pending = null)));
    return this.pending;
  }

  reset(): void {
    this.disabled.set([]);
    this.superAdmin.set(false);
    this.loaded.set(false);
  }

  list(): Observable<PlatformModule[]> {
    return this.http.get<PlatformModule[]>(`${this.base}/platform/modules`);
  }

  setEnabled(key: string, enabled: boolean): Observable<PlatformModule> {
    return this.http.put<PlatformModule>(`${this.base}/platform/modules/${key}`, { enabled }).pipe(
      tap(m => {
        this.disabled.update(list => (m.enabled ? list.filter(k => k !== m.key) : [...new Set([...list, m.key])]));
      }),
    );
  }
}
