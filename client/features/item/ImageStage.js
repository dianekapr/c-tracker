'use client';

/* eslint-disable @next/next/no-img-element -- private images need the session cookie */
import { useState } from 'react';
import EmptySleeve from '@/components/ui/EmptySleeve';
import { BUTTON } from '@/lib/styles';
import { imageUrl } from '@/services/api';

const LABELS = { MAIN: 'Main', FRONT: 'Front', BACK: 'Back', ADDITIONAL: 'Extra' };

export default function ImageStage({ item }) {
  const front = item.images.find((image) => image.role === 'FRONT');
  const back = item.images.find((image) => image.role === 'BACK');
  const [selectedId, setSelectedId] = useState(item.coverImageId);
  const selected = item.images.find((image) => image.id === selectedId) ?? item.images[0];
  const canFlip = front && back && (selected?.id === front.id || selected?.id === back.id);

  if (!selected) {
    return (
      <div className="self-start rounded-card border border-line bg-surface p-4 shadow-card">
        <div className="rounded-xl bg-cream p-3">
          <div className="aspect-[2/3]">
            <EmptySleeve />
          </div>
        </div>
      </div>
    );
  }

  const face = (image, className) => (
    <img
      src={imageUrl(image.id, 'full')}
      alt={`${item.name}, ${LABELS[image.role].toLowerCase()}`}
      className={`size-full object-contain ${className}`}
    />
  );

  return (
    <div>
      <div className="rounded-card border border-line bg-surface p-4 shadow-card">
        {canFlip ? (
          <div className="aspect-[2/3] [perspective:1200px]">
            <div
              className={`relative size-full transition-transform duration-500 [transform-style:preserve-3d] ${
                selected.id === back.id ? '[transform:rotateY(180deg)]' : ''
              }`}
            >
              <div className="absolute inset-0 [backface-visibility:hidden]" aria-hidden={selected.id !== front.id}>
                {face(front, '')}
              </div>
              <div
                className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]"
                aria-hidden={selected.id !== back.id}
              >
                {face(back, '')}
              </div>
            </div>
          </div>
        ) : (
          <div className="aspect-[2/3]">{face(selected, '')}</div>
        )}
      </div>

      {canFlip && (
        <button
          type="button"
          className={`${BUTTON.secondary} mt-3 w-full`}
          onClick={() => setSelectedId(selected.id === front.id ? back.id : front.id)}
        >
          Turn over to the {selected.id === front.id ? 'back' : 'front'}
        </button>
      )}

      {item.images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {item.images.map((image) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => setSelectedId(image.id)}
                aria-pressed={image.id === selected.id}
                className={`block overflow-hidden rounded-lg border-2 ${
                  image.id === selected.id ? 'border-navy' : 'border-line'
                }`}
              >
                <img src={imageUrl(image.id, 'thumb')} alt={LABELS[image.role]} className="size-16 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
