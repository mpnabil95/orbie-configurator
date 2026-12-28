import { useEffect, useId, useRef, useState } from 'react';
import { Sparkle } from './primitives';

export default function Marquee({ items, pauseLabel, resumeLabel, visualRepetitions = 1 }: {
  readonly items: readonly string[];
  readonly pauseLabel: string;
  readonly resumeLabel: string;
  readonly visualRepetitions?: number;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const node = viewport.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="orbie-marquee" data-running={visible && !paused}>
      <ul className="sr-only">
        {items.map(item => <li key={item}>{item}</li>)}
      </ul>
      <div ref={viewport} id={id} className="orbie-marquee-viewport" aria-hidden="true">
        <div className="orbie-marquee-track">
          {[0, 1].map(copy => (
            <div className="orbie-marquee-group" key={copy}>
              {Array.from({ length: visualRepetitions }, (_, repetition) => items.map(item => (
                <span className="orbie-marquee-item" key={`${repetition}-${item}`}
                  data-repeat={repetition > 0 ? 'true' : undefined}>
                  <Sparkle className="orbie-marquee-sparkle" />
                  {item}
                </span>
              )))}
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="orbie-marquee-toggle" aria-controls={id}
        aria-label={paused ? resumeLabel : pauseLabel} onClick={() => setPaused(value => !value)}>
        {paused ? (
          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
            <path d="M5 3l8 5-8 5z" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
            <path d="M4 3h3v10H4zm5 0h3v10H9z" />
          </svg>
        )}
      </button>
    </div>
  );
}
