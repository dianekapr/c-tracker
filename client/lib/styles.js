const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-button px-5 py-2.5 text-sm font-semibold transition active:translate-y-0 disabled:pointer-events-none disabled:opacity-60';

export const BUTTON = {
  primary: `${button} bg-coral !font-extrabold text-on-coral shadow-[0_10px_22px_-10px_var(--color-coral)] hover:-translate-y-px hover:bg-sun hover:text-on-sun hover:shadow-[0_12px_24px_-10px_var(--color-sun)]`,
  secondary: `${button} bg-ocean/12 !font-bold text-ocean-ink hover:bg-ocean hover:text-on-ocean`,
  danger: `${button} bg-danger/10 !font-bold text-danger-ink hover:bg-danger/20`,
};

// Text boxes, dates and the dropdown trigger share one height and edge.
export const INPUT =
  'min-h-11 w-full rounded-input border border-line-strong bg-surface px-3.5 py-2 text-sm transition-colors placeholder:text-muted-ink hover:border-line-strong focus:border-ocean focus:ring-4 focus:ring-ocean/15 disabled:cursor-not-allowed disabled:border-line disabled:bg-sky/60 disabled:text-muted-ink';
export const PANEL = 'min-w-0 rounded-card bg-surface/80 p-5 shadow-card sm:p-6';
