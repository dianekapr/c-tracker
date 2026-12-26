const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-button px-5 py-2.5 text-sm font-semibold transition active:translate-y-0 disabled:pointer-events-none disabled:opacity-60';

export const BUTTON = {
  primary: `${button} bg-coral !font-bold text-on-coral shadow-[0_3px_0_var(--color-navy)] hover:-translate-y-px hover:bg-sun hover:shadow-[0_4px_0_var(--color-navy)] active:shadow-[0_1px_0_var(--color-navy)]`,
  secondary: `${button} border-2 border-ocean bg-surface text-ocean-ink hover:bg-ocean hover:text-white`,
  danger: `${button} border-2 border-danger bg-surface text-danger-ink hover:bg-danger/10`,
};

// Text boxes, dates and the dropdown trigger share one height and edge.
export const INPUT =
  'min-h-11 w-full rounded-input border border-line-strong bg-surface px-3.5 py-2 text-sm transition-colors placeholder:text-muted-ink hover:border-line-strong focus:border-ocean focus:ring-4 focus:ring-ocean/15 disabled:cursor-not-allowed disabled:border-line disabled:bg-sky/60 disabled:text-muted-ink';
export const PANEL = 'min-w-0 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6';
