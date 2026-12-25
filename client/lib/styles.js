const button =
  'inline-flex items-center justify-center rounded-button px-5 py-2.5 text-sm font-semibold transition active:translate-y-0 disabled:pointer-events-none disabled:opacity-60';

export const BUTTON = {
  primary: `${button} bg-navy text-white hover:-translate-y-px hover:shadow-card`,
  secondary: `${button} border border-dusty text-navy hover:bg-dusty/10`,
  danger: `${button} border border-danger text-danger-ink hover:bg-danger/10`,
};

export const INPUT =
  'w-full rounded-input border border-line-strong bg-surface px-3 py-2 text-sm disabled:opacity-60';
export const PANEL = 'rounded-card border border-line bg-surface p-5 shadow-card sm:p-6';
