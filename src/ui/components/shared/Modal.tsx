import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Native modal dialog that gives focus back to whatever had it before. */
export default function Modal({ open, titleId, onDismiss, dismissOnBackdrop = false, className = 'w-[min(92vw,32rem)] rounded-panel p-6', children }: {
  readonly open: boolean;
  readonly titleId: string;
  readonly onDismiss: () => void;
  /** Needs a dialog without padding, so that only the backdrop itself counts. */
  readonly dismissOnBackdrop?: boolean;
  /** Size, corners and padding. */
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      node.showModal();
    } else if (!open && node.open) {
      node.close();
      if (previous.current?.isConnected) previous.current.focus();
      else document.getElementById('main')?.focus();
    }
  }, [open]);

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      className={`m-auto border border-chrome-silver bg-paper-white text-deep-ink backdrop:bg-black/50 ${className}`}
      onClick={event => { if (dismissOnBackdrop && event.target === event.currentTarget) onDismiss(); }}
      onCancel={event => { event.preventDefault(); onDismiss(); }}>
      {open && children}
    </dialog>
  );
}
