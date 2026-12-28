import { useEffect, useState, type ChangeEvent, type FocusEvent } from 'react';
import { matchPath } from 'react-router-dom';
import { ROUTE_PATHS } from '../../config/routes';
import type { AccountHandle } from '../../studio/accountContext';

export const MIN_PASSWORD = 8;

export type AuthIssue =
  | 'nameRequired' | 'nameInvalid' | 'emailRequired' | 'emailInvalid' | 'emailTaken' | 'passwordRequired' | 'passwordShort' | 'repeatRequired' | 'passwordMismatch'
  | 'phoneInvalid' | 'currentRequired' | 'currentWrong';
export type AuthValues = Readonly<Record<string, string>>;
export type AuthIssues = Readonly<Partial<Record<string, AuthIssue>>>;

function emailIssue(email = ''): AuthIssue | undefined {giu
  const value = email.trim();
  return !value ? 'emailRequired' : /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value) ? undefined : 'emailInvalid';
}

/** The length is not checked here: that rule is for new passwords only. */
export function checkLogin({ email, password }: AuthValues): AuthIssues {
  return { email: emailIssue(email), password: password ? undefined : 'passwordRequired' };
}

export function checkRegister({ name, email, password, repeat }: AuthValues): AuthIssues {
  return {
    name: name?.trim() ? undefined : 'nameRequired',
    email: emailIssue(email),
    password: !password ? 'passwordRequired' : password.length < MIN_PASSWORD ? 'passwordShort' : undefined,
    repeat: !repeat ? 'repeatRequired' : repeat !== password ? 'passwordMismatch' : undefined,
  };
}

function valuesOf(form: HTMLFormElement): AuthValues {
  return Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, String(value)]));
}

/** The server's phone rule: optional, but when present it needs a digit and only digits, spaces, + or -. */
export function checkProfile({ name, phoneWa }: AuthValues): AuthIssues {
  const phone = phoneWa?.trim() ?? '';
  return {
    name: !name?.trim() ? 'nameRequired' : name.trim().length > 100 ? 'nameInvalid' : undefined,
    phoneWa: phone && (!/^(?=.*[0-9])[0-9 +\-.]+$/.test(phone) || phone.length > 25) ? 'phoneInvalid' : undefined,
  };
}

/** Values include the current password only when the account already has one. */
export function checkPassword({ currentPassword, password, repeat }: AuthValues, hasPassword: boolean): AuthIssues {
  return {
    ...(hasPassword ? { currentPassword: currentPassword ? undefined : 'currentRequired' } : {}),
    password: !password ? 'passwordRequired' : password.length < MIN_PASSWORD ? 'passwordShort' : undefined,
    repeat: !repeat ? 'repeatRequired' : repeat !== password ? 'passwordMismatch' : undefined,
  };
}

export function checkVerify({ password }: AuthValues): AuthIssues {
  return { password: password ? undefined : 'passwordRequired' };
}

/** Query values of a verification link; nothing here tells whether the link is genuinely valid. */
export function verificationParams(search: string):
  | { id: string; hash: string; expires: string; signature: string }
  | null {
  const params = new URLSearchParams(search);
  const id = params.get('id');
  const hash = params.get('hash');
  const expires = params.get('expires');
  const signature = params.get('signature');
  return id && hash && expires && signature ? { id, hash, expires, signature } : null;
}

/** Checks fields when they are left and when the form is sent. Values stay in the inputs, never in state. */
export function useFormCheck(check: (values: AuthValues) => AuthIssues) {
  const [issues, setIssues] = useState<AuthIssues>({});
  /** A changed password also decides whether its repetition matches. */
  const affected = (name: string) => name === 'password' ? ['password', 'repeat'] : [name];
  const reject = (next: AuthIssues) => setIssues(previous => ({ ...previous, ...next }));
  return {
    issues,
    reject,
    onBlur(event: FocusEvent<HTMLFormElement>) {
      const { name } = event.target as unknown as HTMLInputElement;
      if (!name) return;
      const values = valuesOf(event.currentTarget);
      const found = check(values);
      // An empty field is reported only when the form is sent.
      setIssues(previous => ({ ...previous, ...Object.fromEntries(affected(name).filter(key => values[key]).map(key => [key, found[key]])) }));
    },
    onChange(event: ChangeEvent<HTMLFormElement>) {
      const { name } = event.target as unknown as HTMLInputElement;
      setIssues(previous => affected(name).some(key => previous[key])
        ? { ...previous, ...Object.fromEntries(affected(name).map(key => [key, undefined])) } : previous);
    },
    /** The values when everything is valid; otherwise null, with the first wrong field focused. */
    submit(form: HTMLFormElement): AuthValues | null {
      const values = valuesOf(form);
      const found = check(values);
      setIssues(found);
      const wrong = Object.keys(found).find(key => found[key]);
      if (!wrong) return values;
      (form.elements.namedItem(wrong) as HTMLInputElement | null)?.focus();
      return null;
    },
  };
}

/** Where to go after signing in. Only this app's own pages count, and never the sign-in pages themselves. */
export function returnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from !== 'string') return ROUTE_PATHS.account;
  const path = from.split(/[?#]/)[0];
  const known = Object.values(ROUTE_PATHS)
    .some(route => route !== ROUTE_PATHS.login && route !== ROUTE_PATHS.register && route !== ROUTE_PATHS.verifyEmail && matchPath(route, path));
  return known && !from.startsWith('//') ? from : ROUTE_PATHS.account;
}

/**
 * True while an earlier session may still turn out to be valid. The status starts as `guest` until the
 * controller resumes, so `guest` alone does not mean signed out. Resumes at most once, because the hint
 * cookie can outlive the session.
 */
export function useSessionPending({ state: { status, busy }, cloud, controller }: AccountHandle): boolean {
  const [tried, setTried] = useState(false);
  // Signing in sets the same cookie halfway, hence `busy`.
  const unresolved = status === 'guest' && !busy && !tried && cloud.mayHaveSession();
  useEffect(() => {
    if (!unresolved) return;
    setTried(true);
    void controller.resume();
  }, [unresolved, controller]);
  return status === 'checking' || unresolved;
}

/** First letters of the first and last name; the email helps out when there is no name. */
export function initials({ name, email }: { readonly name: string; readonly email: string }): string {
  const words = (name.trim() || email).split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map(word => [...word][0] ?? '').join('').toUpperCase();
}
