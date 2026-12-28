'use client';

import Link from 'next/link';
import { useState } from 'react';
import ActivityTag from '@/components/ui/ActivityTag';
import CategoryTag from '@/components/ui/CategoryTag';
import EmptySleeve from '@/components/ui/EmptySleeve';
import { HeartIcon } from '@/components/ui/Icons';
import FlipCard from '@/features/item/FlipCard';
import { CONDITION_LABELS, formatIdr } from '@/lib/format';
import { categoryColor } from '@/lib/palette';
import { imageUrl } from '@/services/api';
import { t } from '@/lib/i18n';

// A 2:3 picture on a mat.
// The mat takes the category's colour.
export function CardImage({ src, alt, category }) {
  const photocard = category === 'photocard';
  return (
    <div className={`overflow-hidden rounded-3xl ${categoryColor(category).mat}`}>
      <div className="aspect-[2/3]">
        {src ? (
          // Plain <img>: the optimizer cannot send the session cookie, and the
          // API already serves resized WebP.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className={`size-full transition duration-300 group-hover:scale-[1.03] ${
              photocard ? 'object-cover' : 'object-contain'
            }`}
          />
        ) : (
          <EmptySleeve />
        )}
      </div>
    </div>
  );
}

// Shared with the wishlist, so both shelves look alike.
export const CARD_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-5';
export const CARD = 'group flex flex-col rounded-3xl p-1.5 transition duration-200 hover:-translate-y-1 hover:bg-surface/70';

// A photocard turns over where it lies, so only its caption opens the item.
// Everything else opens from anywhere on the card.
export default function SpecimenCard({ item }) {
  const [turns, setTurns] = useState(0);
  const flips = item.category.slug === 'photocard';
  const who = item.member?.name ?? item.unit?.name ?? t('Group');
  const value = formatIdr(item.valuation.valueIdr);
  const href = `/items/${item.id}`;
  const photo = (id) => id && imageUrl(id);

  const picture = (
    <div className="relative">
      {item.isFavorite && (
        <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-surface/80 p-1.5 text-coral backdrop-blur">
          <HeartIcon filled className="size-4" />
          <span className="sr-only">{t('Favourite')}</span>
        </span>
      )}
      {flips ? (
        <FlipCard
          name={item.name}
          front={photo(item.frontImageId)}
          back={photo(item.backImageId)}
          turns={turns}
          onTurn={setTurns}
        />
      ) : (
        <CardImage src={photo(item.coverImageId)} alt="" category={item.category.slug} />
      )}
      {/* Tags rest on the foot of the picture. */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex flex-wrap gap-1">
        <CategoryTag category={item.category} className="shadow-card" />
        <ActivityTag activity={item.activity} className="shadow-card" />
      </div>
    </div>
  );

  const caption = (
    <div className="flex flex-1 flex-col px-1 pt-3">
      <h3 className="line-clamp-2 break-words text-base font-extrabold leading-snug text-navy">{item.name}</h3>
      <p className="mt-0.5 truncate text-xs text-muted-ink">
        {item.group.name} · {who}
      </p>
      {(value || item.condition !== 'UNSPECIFIED') && (
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 pt-2">
          {value && (
            <span className="font-display text-sm text-teal-ink">
              {value}
              {item.valuation.confidence === 'STALE' && (
                <span className="ml-1 font-body text-xs text-muted-ink">{t('(stale)')}</span>
              )}
            </span>
          )}
          {item.condition !== 'UNSPECIFIED' && (
            <span className="text-[11px] text-muted-ink">{CONDITION_LABELS[item.condition]}</span>
          )}
        </div>
      )}
    </div>
  );

  return flips ? (
    <div className={CARD}>
      {picture}
      <Link href={href} className="flex flex-1 flex-col rounded-2xl">
        {caption}
      </Link>
    </div>
  ) : (
    <Link href={href} className={CARD}>
      {picture}
      {caption}
    </Link>
  );
}
