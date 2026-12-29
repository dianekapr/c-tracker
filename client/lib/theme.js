// Kept in a cookie, like the language, so the server renders the right colours at once.
// The colours themselves are in app/themes.css.
// Ids stay as they were, so a saved choice survives a rename.
export const THEMES = [
  { id: 'sky', name: 'Sky Pop' },
  { id: 'midnight', name: 'Midnight' },
  { id: 'blossom', name: 'Rosewater' },
  { id: 'matcha', name: 'Matcha Grove' },
  { id: 'cocoa', name: 'Espresso Club' },
  { id: 'wine', name: 'Wine Cellar' },
  { id: 'lemon', name: 'Lemon Pop' },
  { id: 'lavender', name: 'Lavender Haze' },
  { id: 'lagoon', name: 'Deep Lagoon' },
  { id: 'graphite', name: 'Graphite Lime' },
];
export const DEFAULT_THEME = 'sky';
export const THEME_COOKIE = 'theme';

export const asTheme = (value) => (THEMES.some(({ id }) => id === value) ? value : DEFAULT_THEME);
