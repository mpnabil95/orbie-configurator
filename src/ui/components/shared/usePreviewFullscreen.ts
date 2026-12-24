import { useEffect, useRef, useState } from 'react';

/** Native fullscreen for a preview, with a focus-trapped overlay where the browser refuses it. */
export function usePreviewFullscreen() {
  const wrapper = useRef<HTMLDivElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const pendingFullscreen = useRef(false);
  const [entering, setEntering] = useState(false);
  const [fullscreen, setFullscreen] = useState<'native' | 'overlay' | null>(null);

  useEffect(() => {
    const element = wrapper.current;
    const syncFullscreen = () => {
      if (document.fullscreenElement === element) setFullscreen('native');
      else setFullscreen(current => current === 'native' ? null : current);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      if (document.fullscreenElement === element) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!fullscreen || !wrapper.current) return;
    const element = wrapper.current;
    const button = fullscreenButton.current;
    button?.focus();
    const blocked: HTMLElement[] = [];
    if (fullscreen === 'overlay') {
      for (let node: HTMLElement | null = element; node && node !== document.body; node = node.parentElement) {
        for (const sibling of node.parentElement?.children ?? []) {
          if (sibling instanceof HTMLElement && sibling !== node && !sibling.inert) {
            sibling.inert = true;
            blocked.push(sibling);
          }
        }
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && fullscreen === 'overlay') {
        event.preventDefault();
        setFullscreen(null);
      }
      if (event.key !== 'Tab' || fullscreen !== 'overlay' || !element) return;
      const controls = [...element.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), [tabindex="0"]')];
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      blocked.forEach(sibling => { sibling.inert = false; });
      if (button?.isConnected) button.focus();
    };
  }, [fullscreen]);

  async function toggleFullscreen() {
    const element = wrapper.current;
    if (!element || pendingFullscreen.current) return;
    if (fullscreen === 'overlay') {
      setFullscreen(null);
      return;
    }
    if (document.fullscreenElement === element) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    pendingFullscreen.current = true;
    setEntering(true);
    try {
      await element.requestFullscreen();
      if (document.fullscreenElement !== element) throw new Error('Fullscreen unavailable');
    } catch {
      if (element.isConnected) setFullscreen('overlay');
    } finally {
      pendingFullscreen.current = false;
      if (element.isConnected) setEntering(false);
    }
  }

  return { wrapper, fullscreenButton, entering, fullscreen, toggleFullscreen };
}
