'use client';

/* eslint-disable @next/next/no-img-element -- local previews and private images */
import { useToast } from '@/components/ui/Toast';
import { imageUrl } from '@/services/api';
import { t } from '@/lib/i18n';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;

export const slotsFor = (slug) =>
  slug === 'photocard'
    ? [['FRONT', t('Front')], ['BACK', t('Back')]]
    : [['MAIN', t('Main image')]];

export function Tile({ src, label, onRemove }) {
  return (
    <figure className="w-28">
      <div className="aspect-[2/3] overflow-hidden rounded-xl border border-line bg-blush">
        <img src={src} alt={label} className="size-full object-contain" />
      </div>
      <button type="button" onClick={onRemove} className="mt-1 text-xs font-semibold text-danger-ink underline">
        {t('Remove')}{' '}{label.toLowerCase()}
      </button>
    </figure>
  );
}

export function Picker({ label, multiple, onPick }) {
  const toast = useToast();

  function change(event) {
    const files = [...event.target.files];
    event.target.value = '';
    const usable = files.filter((file) => ACCEPT.includes(file.type) && file.size <= MAX_BYTES);
    if (usable.length < files.length) {
      toast(t('Use JPEG, PNG or WebP images up to 10 MB. iPhone HEIC photos need converting.'), 'error');
    }
    if (usable.length) onPick(usable);
  }

  return (
    <label className="grid aspect-[2/3] w-28 cursor-pointer place-items-center rounded-3xl bg-blush p-2 text-center text-xs font-bold text-navy focus-within:outline-2 focus-within:outline-navy hover:bg-blush">
      {label}
      <input type="file" accept={ACCEPT.join(',')} multiple={multiple} onChange={change} className="sr-only" />
    </label>
  );
}

// Nothing is uploaded or deleted until the form is saved.
export default function ImageFields({ slug, existing, removed, added, onAdd, onDrop, onRemoveExisting, urlFor = imageUrl }) {
  const kept = existing.filter((image) => !removed.includes(image.id));

  return (
    <div className="flex flex-wrap gap-4">
      {slotsFor(slug).map(([role, label]) => {
        const fresh = added.find((entry) => entry.role === role);
        const saved = kept.find((image) => image.role === role);
        if (fresh) return <Tile key={role} src={fresh.url} label={label} onRemove={() => onDrop(fresh)} />;
        if (saved) {
          return (
            <Tile key={role} src={urlFor(saved.id, 'card')} label={label} onRemove={() => onRemoveExisting(saved.id)} />
          );
        }
        return <Picker key={role} label={t('Add {label}', { label: label.toLowerCase() })} onPick={([file]) => onAdd(role, [file])} />;
      })}
      {kept
        .filter((image) => image.role === 'ADDITIONAL')
        .map((image) => (
          <Tile key={image.id} src={urlFor(image.id, 'card')} label={t('Extra photo')} onRemove={() => onRemoveExisting(image.id)} />
        ))}
      {added
        .filter((entry) => entry.role === 'ADDITIONAL')
        .map((entry) => (
          <Tile key={entry.url} src={entry.url} label={t('Extra photo')} onRemove={() => onDrop(entry)} />
        ))}
      {/* A photocard is its two sides; only other things take extra photos. */}
      {slug !== 'photocard' && (
        <Picker label={t('Add extra photos')} multiple onPick={(files) => onAdd('ADDITIONAL', files)} />
      )}
    </div>
  );
}
