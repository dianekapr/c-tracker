'use client';

/* eslint-disable @next/next/no-img-element -- private images need the session cookie */
import { useState } from 'react';
import EmptySleeve from '@/components/ui/EmptySleeve';
import { imageUrl } from '@/services/api';
import FlipCard from './FlipCard';
import { t } from '@/lib/i18n';

const LABELS = { MAIN: 'Main', FRONT: 'Front', BACK: 'Back', ADDITIONAL: 'Extra' };

export default function ImageStage({ item }) {
  const card = item.category.slug === 'photocard';
  const front = item.images.find((image) => image.role === 'FRONT');
  const back = item.images.find((image) => image.role === 'BACK');
  // A photocard shows either the card or one of its extra photos.
  const [selectedId, setSelectedId] = useState(card ? null : item.coverImageId);
  const [turns, setTurns] = useState(0);
  const picked = item.images.find((image) => image.id === selectedId);
  const selected = card ? picked : (picked ?? item.images[0]);
  const side = Math.abs(turns % 2) === 1 ? back : front;
  const current = selected ?? (card ? side : null);

  function show(image) {
    if (card && (image.role === 'FRONT' || image.role === 'BACK')) {
      setSelectedId(null);
      // Turn only if the other side is up.
      if ((image.role === 'BACK') !== (Math.abs(turns % 2) === 1)) setTurns(turns + 1);
    } else setSelectedId(image.id);
  }

  const full = (image) => image && imageUrl(image.id, 'full');

  return (
    <div className="self-start">
      <div className="rounded-card bg-surface/70 p-4">
        {card && !selected ? (
          <FlipCard name={item.name} front={full(front)} back={full(back)} turns={turns} onTurn={setTurns} />
        ) : selected ? (
          <div className="aspect-[2/3]">
            <img
              src={full(selected)}
              alt={`${item.name}, ${t(LABELS[selected.role]).toLowerCase()}`}
              className="size-full object-contain"
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl bg-blush">
            <div className="aspect-[2/3]">
              <EmptySleeve />
            </div>
          </div>
        )}
      </div>

      {card && !selected && <p className="mt-3 text-center text-xs text-muted-ink">{t('Tap or swipe to flip')}</p>}

      {item.images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {item.images.map((image) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => show(image)}
                aria-pressed={image.id === current?.id}
                className={`block overflow-hidden rounded-lg border-2 ${
                  image.id === current?.id ? 'border-navy' : 'border-line'
                }`}
              >
                <img src={imageUrl(image.id, 'thumb')} alt={t(LABELS[image.role])} className="size-16 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
