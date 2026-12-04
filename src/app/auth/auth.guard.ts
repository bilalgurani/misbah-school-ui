// src/app/auth/auth.guard.ts
import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { ModulesService, moduleForPath } from '../platform/modules.service';
import { AuthService } from './auth.service';

export class AuthGuards {
  static authGuard: CanActivateFn = () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    // Check both service signal and direct localStorage token existence
    const hasToken = authService.isAuthenticated();

    if (hasToken) {
      return true;
    }

    return router.createUrlTree(['/login']);
  };

  static redirectIfAuthenticatedGuard: CanActivateFn = () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const hasToken = authService.isAuthenticated();

    if (hasToken) {
      return router.createUrlTree([authService.mustChangePassword() ? '/change-password' : '/dashboard']);
    }

    return true;
  };

  // Locks users with a temporary password to the change-password page.
  static passwordChangeGuard: CanActivateChildFn = (_route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.mustChangePassword() && !state.url.startsWith('/change-password')) {
      return router.createUrlTree(['/change-password']);
    }

    return true;
  };

  // Pages of a module the school's plan has switched off go back to the dashboard.
  static moduleGuard: CanActivateChildFn = (_route, state) => {
    const modules = inject(ModulesService);
    const router = inject(Router);

    const key = moduleForPath(state.url);
    if (!key) {
      return true;
    }
    return modules.ensureLoaded().pipe(map(() => (modules.isOn(key) ? true : router.createUrlTree(['/dashboard']))));
  };

  // Only the platform owner may open the module switches.
  static superAdminGuard: CanActivateFn = () => {
    const modules = inject(ModulesService);
    const router = inject(Router);

    return modules.ensureLoaded().pipe(map(() => (modules.superAdmin() ? true : router.createUrlTree(['/dashboard']))));
  };

  static roleGuard = (...allowedRoles: string[]): CanActivateFn => {
    return () => {
      const authService = inject(AuthService);
      const router = inject(Router);

      const hasToken = authService.isAuthenticated();
      if (!hasToken) {
        return router.createUrlTree(['/login']);
      }

      return authService.hasRole(allowedRoles)
        ? true
        : router.createUrlTree(['/dashboard']);
    };
  };
}