// Accent colours by category and wish status. The name is always written too,
// so colour is never the only way to tell them apart. Class names are spelled
// out in full for Tailwind to find them.
const CATEGORY = {
  photocard: { dot: 'bg-coral', tag: 'bg-coral/20' },
  album: { dot: 'bg-dusty', tag: 'bg-dusty/20' },
  photobook: { dot: 'bg-butter', tag: 'bg-butter/30' },
  merchandise: { dot: 'bg-navy', tag: 'bg-navy/10' },
  doll: { dot: 'bg-coral', tag: 'bg-coral/20' },
  other: { dot: 'bg-line-strong', tag: 'bg-line' },
};

export const categoryColor = (slug) => CATEGORY[slug] ?? CATEGORY.other;

export const WISH_STATUS_TAGS = {
  WANTED: 'bg-coral/25',
  SEARCHING: 'bg-dusty/25',
  ORDERED: 'bg-butter/45',
  ACQUIRED: 'bg-success/25',
  DROPPED: 'bg-line',
};

export const BAR_COLORS = ['bg-navy', 'bg-coral', 'bg-dusty', 'bg-butter'];
