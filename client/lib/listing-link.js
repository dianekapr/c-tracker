import { t } from './i18n';

// A readable name for a listing link, taken from the address alone: the page is
// never fetched. Shopee and Tokopedia put the listing's title in it.
export function describeListingLink(link) {
  let host, parts;
  try {
    const url = new URL(link);
    host = url.hostname.replace(/^(www|m)\./, '');
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return { title: t('Open link'), site: '' };
  }
  const words = (slug) => slug.replace(/[-_]+/g, ' ').trim();

  if (host === 'shopee.co.id') {
    const slug = parts.length === 1 && parts[0].match(/^(.+)-i\.\d+\.\d+$/)?.[1];
    if (slug) return { title: words(slug), site: 'Shopee' };
  }
  if (host === 'tokopedia.com' && parts.length === 2) {
    const [shop, slug] = parts;
    // Product addresses end in long id numbers.
    return { title: words(slug.replace(/(-\d{10,})+(-\w+)?$/, '')), site: `Tokopedia · ${shop}` };
  }
  // No title in the address: the site and the last part tell listings apart.
  return { title: [host, parts.at(-1)].filter(Boolean).join(' · '), site: '' };
}

// Matched against the host, including subdomains and share links.
const SOURCES = [
  [/(^|\.)(shopee\.[a-z.]+|shp\.ee)$/, 'Shopee'],
  [/(^|\.)(tokopedia\.(com|link))$/, 'Tokopedia'],
  [/(^|\.)mercari\.com$/, 'Mercari'],
  [/(^|\.)ebay\.[a-z.]+$/, 'eBay'],
  [/(^|\.)bunjang\.(co\.kr|com)$|(^|\.)globalbunjang\.com$/, 'Bunjang'],
  [/(^|\.)carousell\.[a-z.]+$/, 'Carousell'],
  [/(^|\.)(x\.com|twitter\.com)$/, 'X'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
];

// Where a link leads, or '' when it is not a link.
export function sourceFromLink(link) {
  let host;
  try {
    host = new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
  return SOURCES.find(([pattern]) => pattern.test(host))?.[1] ?? host.slice(0, 80);
}
