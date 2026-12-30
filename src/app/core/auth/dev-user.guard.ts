import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { isDevUser } from '../utils/is-dev-user';
import { AuthService } from './auth.service';

export const devUserGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.ensureAuthenticated().pipe(
    map((ok) => {
      if (!ok) {
        router.navigate(['/login']);
        return false;
      }
      if (isDevUser(auth.currentUser())) return true;
      router.navigate(['/']);
      return false;
    }),
  );
};
