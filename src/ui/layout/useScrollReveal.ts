import { useEffect, useLayoutEffect, type RefObject } from 'react';

/**
 * Animate-on-scroll for elements marked `data-aos="up"` or `data-aos="fade"`.
 * The state lives in `data-aos-state`, which React never renders: re-renders cannot reset it,
 * and content stays visible when this hook does not run. Do not nest marked elements, and do not
 * mark one that has its own CSS `animation`. The animations themselves are in styles.css.
 */
const STATE = 'data-aos-state';
const DELAY = '--aos-delay';
const STAGGER_MS = 70;
const MAX_DELAY_MS = 280;

export type RevealAction = 'wait' | 'animate' | 'show';

/** Elements already above the viewport (anchor jump, fast scroll) appear without animation. */
export function revealAction(entry: { readonly isIntersecting: boolean; readonly bottom: number }): RevealAction {
  if (entry.bottom <= 0) return 'show';
  return entry.isIntersecting ? 'animate' : 'wait';
}

/** Elements that enter together follow each other, but the last one never waits long. */
export function staggerDelay(order: number): number {
  return Math.min(order * STAGGER_MS, MAX_DELAY_MS);
}

function show(element: HTMLElement) {
  element.removeAttribute(STATE);
  element.style.removeProperty(DELAY);
}

export function useScrollReveal(root: RefObject<HTMLElement | null>, pathname: string) {
  // Before paint, so nothing is seen and then hidden.
  useLayoutEffect(() => {
    const container = root.current;
    if (!container || typeof IntersectionObserver === 'undefined'
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const elements = [...container.querySelectorAll<HTMLElement>('[data-aos]')];
    for (const element of elements) element.setAttribute(STATE, 'wait');
    return () => elements.forEach(show);
  }, [root, pathname]);

  // After paint, when the new page has its scroll position.
  useEffect(() => {
    const container = root.current;
    const waiting = container?.querySelectorAll<HTMLElement>(`[${STATE}="wait"]`);
    if (!container || !waiting?.length) return undefined;

    const observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        const action = revealAction({ isIntersecting: entry.isIntersecting, bottom: entry.boundingClientRect.bottom });
        if (action === 'wait') continue;
        observer.unobserve(element);
        if (action === 'show') show(element);
        else {
          element.style.setProperty(DELAY, `${staggerDelay(order++)}ms`);
          element.setAttribute(STATE, 'in');
        }
      }
      // The tall top margin also reports elements that a jump skipped over.
    }, { threshold: 0.15, rootMargin: '100000px 0px 0px 0px' });
    waiting.forEach(element => observer.observe(element));

    const finish = (event: AnimationEvent) => {
      if (event.animationName.startsWith('aos-')) show(event.target as HTMLElement);
    };
    container.addEventListener('animationend', finish);
    container.addEventListener('animationcancel', finish);
    return () => {
      observer.disconnect();
      container.removeEventListener('animationend', finish);
      container.removeEventListener('animationcancel', finish);
    };
  }, [root, pathname]);
}
