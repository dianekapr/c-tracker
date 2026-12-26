const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-button px-5 py-2.5 text-sm font-semibold transition active:translate-y-0 disabled:pointer-events-none disabled:opacity-60';

export const BUTTON = {
  primary: `${button} bg-navy text-white shadow-[0_3px_0_var(--color-butter)] hover:-translate-y-px hover:shadow-[0_4px_0_var(--color-butter)] active:shadow-[0_1px_0_var(--color-butter)]`,
  secondary: `${button} border border-dusty bg-surface text-navy hover:bg-dusty/10`,
  danger: `${button} border border-danger bg-surface text-danger-ink hover:bg-danger/10`,
};

// Text boxes, dates and the dropdown trigger share one height and edge.
export const INPUT =
  'min-h-11 w-full rounded-input border border-line-strong/60 bg-surface px-3.5 py-2 text-sm transition-colors placeholder:text-muted-ink hover:border-line-strong focus:border-navy disabled:cursor-not-allowed disabled:border-line disabled:bg-cream/60 disabled:text-muted-ink';
export const PANEL = 'min-w-0 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6';
