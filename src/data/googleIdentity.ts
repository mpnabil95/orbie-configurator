/**
 * Google's own sign-in button. The script is requested only when a login dialog or page mounts the button,
 * and it opens a popup, so the page and its unsaved draft stay in place.
 */
import type { GoogleButtonOptions } from '../application/cloudPorts';

const SCRIPT = 'https://accounts.google.com/gsi/client';

interface GoogleIdentity {
  initialize(options: { client_id: string; callback: (response: { credential?: string }) => void }): void;
  renderButton(target: HTMLElement, options: Record<string, unknown>): void;
}

let loading: Promise<GoogleIdentity> | null = null;

function load(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => { loading = null; script.remove(); reject(new Error('Google sign-in is unavailable')); };
    script.src = SCRIPT;
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      const api = (globalThis as { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
      if (api) resolve(api);
      else fail();
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function mountGoogleButton(clientId: string, target: HTMLElement, { locale, text = 'signin_with', width, onToken, onError }: GoogleButtonOptions) {
  let active = true;
  load().then(google => {
    if (!active) return;
    google.initialize({
      client_id: clientId,
      callback: ({ credential }) => { if (active) { if (credential) onToken(credential); else onError(); } },
    });
    target.replaceChildren();
    google.renderButton(target, { theme: 'outline', size: 'large', shape: 'pill', text, locale, ...(width ? { width } : {}) });
  }).catch(() => { if (active) onError(); });
  return () => { active = false; target.replaceChildren(); };
}
