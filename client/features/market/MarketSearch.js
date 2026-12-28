'use client';

import SectionHeading from '@/components/ui/SectionHeading';
import { useState } from 'react';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { imageUrl } from '@/services/api';
import { t } from '@/lib/i18n';

// The Google page that takes a pasted image.
const LENS = 'https://www.google.com/?olud';

// Ordinary search pages, opened in a new tab. Nothing is read back from them.
const SITES = [
  ['Shopee', (q) => `https://shopee.co.id/search?keyword=${q}`],
  ['Tokopedia', (q) => `https://www.tokopedia.com/search?q=${q}`],
  ['Mercari JP', (q) => `https://jp.mercari.com/search?keyword=${q}`],
  ['Bunjang', (q) => `https://globalbunjang.com/search?q=${q}`],
  ['eBay sold', (q) => `https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1`],
];

// The words sellers use. "Other" says nothing to them, so it adds none.
const CATEGORY_WORDS = {
  photocard: 'photocard',
  album: 'album',
  photobook: 'photobook',
  merchandise: 'merch',
  doll: 'doll',
};

// Clipboards take PNG; the archive serves WebP.
async function asPng(url) {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) throw new Error(t('Photo not loaded'));
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(t('Photo not converted')))), 'image/png'),
  );
}

// Puts the photo on the clipboard. The person pastes it into Google themselves,
// so nothing leaves the archive until they do.
function PhotoSearch({ url }) {
  const [result, setResult] = useState(null); // 'copied' or 'failed'

  async function search() {
    try {
      // Called straight from the click, with the image still loading: Safari needs that.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(url) })]);
    } catch {
      return setResult('failed');
    }
    setResult('copied');
    window.open(LENS, '_blank', 'noopener');
  }

  return (
    <div className="mt-3">
      <button type="button" className={BUTTON.primary} onClick={search}>
        {t('Search by photo')}
      </button>
      <p role="status" className="mt-2 text-sm text-muted-ink">
        {result === 'copied' && (
          <>
            {t('Photo copied. Paste it with Ctrl+V or ⌘V.')}{' '}
            <a href={LENS} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
              {t('Open Google')}
            </a>
          </>
        )}
        {result === 'failed' && t('This browser would not copy the photo.')}
      </p>
    </div>
  );
}

// `item` may also be a wish; its photos are then served from their own address.
export default function MarketSearch({ item, urlFor = imageUrl }) {
  // The item's own name is left out: it is often a personal nickname.
  const [query, setQuery] = useState(() =>
    [item.unit?.name ?? item.group.name, item.member?.name, CATEGORY_WORDS[item.category.slug]]
      .filter(Boolean)
      .join(' '),
  );
  const encoded = encodeURIComponent(query.trim());
  const photo =
    item.images.find((image) => image.role === 'FRONT' || image.role === 'MAIN') ?? item.images[0];

  return (
    <section className={PANEL} aria-labelledby="search-heading">
      <SectionHeading id="search-heading" title={t('Find prices')} />
      <input
        type="search"
        aria-label={t('Search words')}
        className={INPUT}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {encoded && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {SITES.map(([label, url]) => (
            <li key={label}>
              <a href={url(encoded)} target="_blank" rel="noopener noreferrer" className={BUTTON.secondary}>
                {label}
                <span className="sr-only">{' '}{t('(opens in a new tab)')}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {photo && <PhotoSearch url={urlFor(photo.id)} />}
    </section>
  );
}
