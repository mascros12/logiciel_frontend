import { CurrentUser } from '../auth/auth.service';

/** El módulo de logs solo lo usa el usuario llamado `dev`. */
export function isDevUser(user: CurrentUser | null | undefined): boolean {
  if (!user) return false;
  const email = (user.email || '').trim().toLowerCase();
  const name = (user.full_name || '').trim().toLowerCase();
  return email === 'dev' || name === 'dev';
}
