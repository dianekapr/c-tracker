// Accent colours by category and wish status. The name is always written too,
// so colour is never the only way to tell them apart. Class names are spelled
// out in full for Tailwind to find them.
const CATEGORY = {
  photocard: { dot: 'bg-coral', tag: 'bg-coral text-on-coral', mat: 'bg-blush' },
  album: { dot: 'bg-ocean', tag: 'bg-ocean text-on-ocean', mat: 'bg-ocean/25' },
  photobook: { dot: 'bg-sun', tag: 'bg-sun text-on-sun', mat: 'bg-sun-soft' },
  merchandise: { dot: 'bg-teal', tag: 'bg-teal text-on-teal', mat: 'bg-teal-soft' },
  doll: { dot: 'bg-coral', tag: 'bg-blush text-ink', mat: 'bg-blush' },
  other: { dot: 'bg-navy', tag: 'bg-navy text-surface', mat: 'bg-line' },
};

export const categoryColor = (slug) => CATEGORY[slug] ?? CATEGORY.other;

export const WISH_STATUS_TAGS = {
  WANTED: 'bg-coral text-on-coral',
  SEARCHING: 'bg-ocean text-on-ocean',
  ORDERED: 'bg-sun text-on-sun',
  ACQUIRED: 'bg-teal text-on-teal',
  DROPPED: 'bg-line text-ink',
};

// The strip of tape and picture mat on a wish slip.
export const WISH_STATUS_ACCENTS = {
  WANTED: { tape: 'bg-coral', mat: 'bg-blush' },
  SEARCHING: { tape: 'bg-ocean', mat: 'bg-sky' },
  ORDERED: { tape: 'bg-sun', mat: 'bg-sun-soft' },
  ACQUIRED: { tape: 'bg-teal', mat: 'bg-teal-soft' },
  DROPPED: { tape: 'bg-line-strong', mat: 'bg-line/60' },
};

export const BAR_COLORS = ['bg-ocean', 'bg-coral', 'bg-teal', 'bg-sun'];
