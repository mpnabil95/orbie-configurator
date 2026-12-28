import { LineIcon } from '../saved/icons';

interface IconProps { readonly className?: string }

export const CloudIcon = ({ className }: IconProps) => (
  <LineIcon className={className}><path d="M7 19A4.5 4.5 0 0 1 6.4 10A6 6 0 0 1 18 9.6A4.7 4.7 0 0 1 17.3 19Z" /></LineIcon>
);

export const LinkIcon = ({ className }: IconProps) => (
  <LineIcon className={className}>
    <path d="M10 13.5A4 4 0 0 0 16 14L19 11A4 4 0 0 0 13.3 5.3L12 6.6M14 10.5A4 4 0 0 0 8 10L5 13A4 4 0 0 0 10.7 18.7L12 17.4" />
  </LineIcon>
);

export const EyeIcon = ({ className, off = false }: IconProps & { readonly off?: boolean }) => (
  <LineIcon className={className}>
    <path d="M2.5 12C4.5 8 8 5.8 12 5.8S19.5 8 21.5 12C19.5 16 16 18.2 12 18.2S4.5 16 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
    {off && <path d="M4 4L20 20" />}
  </LineIcon>
);

export const AlertIcon = ({ className }: IconProps) => (
  <LineIcon className={className}><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12.5M12 16V16.1" /></LineIcon>
);

export const InfoIcon = ({ className }: IconProps) => (
  <LineIcon className={className}><circle cx="12" cy="12" r="9" /><path d="M12 11.5V16.5M12 8V8.1" /></LineIcon>
);

export const PersonIcon = ({ className }: IconProps) => (
  <LineIcon className={className}><circle cx="12" cy="8" r="3.8" /><path d="M5 20A7 7 0 0 1 19 20" /></LineIcon>
);

export const LeaveIcon = ({ className }: IconProps) => (
  <LineIcon className={className}><path d="M9 4H6A2 2 0 0 0 4 6V18A2 2 0 0 0 6 20H9M10 12H20M16.5 8.5L20 12L16.5 15.5" /></LineIcon>
);
