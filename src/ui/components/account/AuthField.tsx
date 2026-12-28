import { useId, useState, type ChangeEvent } from 'react';
import { replaceTemplate } from '../../format/display';
import { accountCopy } from '../../i18n/account';
import { useLocale } from '../../i18n/localeContext';
import { LockIcon } from '../saved/icons';
import { EyeIcon } from './icons';

export interface AuthFieldProps {
  readonly label: string;
  readonly name?: string;
  readonly type?: 'text' | 'email' | 'tel' | 'password';
  readonly placeholder?: string;
  readonly autoComplete?: string;
  readonly hint?: string;
  /** Takes the place of the hint. */
  readonly error?: string;
  readonly disabled?: boolean;
  /** Shows this value read-only, with a lock. */
  readonly lockedValue?: string;
  /** Controlled value for editable fields that are not secrets. */
  readonly value?: string;
  readonly onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** One labelled input of the account pages. What is typed stays in the input itself. */
export default function AuthField({
  label, name, type = 'text', placeholder, autoComplete, hint, error, disabled = false, lockedValue, value, onChange,
}: AuthFieldProps) {
  const { locale } = useLocale();
  const labels = accountCopy[locale];
  const id = useId();
  const [shown, setShown] = useState(false);
  const locked = lockedValue !== undefined;
  const secret = type === 'password';
  const note = error ?? hint;
  const look = error ? 'border-status-error-text bg-[#FFF7F8] text-deep-ink'
    : locked || disabled ? 'border-[#D7DDEB] bg-[#F4F6FC] text-ink-muted'
      : 'border-chrome-silver bg-paper-white text-deep-ink focus:border-electric-blue';
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold leading-[18px] text-deep-ink">{label}</label>
      <div className="relative">
        <input id={id} name={name} type={secret && shown ? 'text' : type} placeholder={placeholder} autoComplete={autoComplete}
          disabled={disabled} {...(locked ? { value: lockedValue, readOnly: true } : value !== undefined ? { value, onChange } : {})}
          {...(secret || type === 'email' ? { autoCapitalize: 'none', spellCheck: false } : {})}
          aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined}
          className={`block h-[46px] w-full rounded-[14px] border px-3.5 text-sm outline-none transition-colors placeholder:text-ink-muted/85 focus:ring-3 focus:ring-[rgba(82,99,255,.18)] disabled:cursor-not-allowed ${secret || locked ? 'pr-12' : ''} ${look}`} />
        {locked && <span role="img" aria-label={labels.locked} className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-ink-muted"><LockIcon className="h-4 w-4" /></span>}
        {secret && <button type="button" disabled={disabled} aria-pressed={shown} aria-label={replaceTemplate(labels.showPassword, { field: label.toLowerCase() })}
          onClick={() => setShown(value => !value)}
          className="absolute inset-y-[5px] right-[5px] grid w-9 place-items-center rounded-[10px] text-ink-muted transition-colors enabled:hover:text-deep-ink disabled:cursor-not-allowed disabled:opacity-60">
          <EyeIcon off={shown} className="h-[18px] w-[18px]" />
        </button>}
      </div>
      {note && <p id={`${id}-note`} className={`mt-1.5 text-xs leading-[18px] ${error ? 'text-status-error-text' : 'text-ink-muted'}`}>{note}</p>}
    </div>
  );
}
