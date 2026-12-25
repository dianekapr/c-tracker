import Link from 'next/link';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import { catalogLabel, formatIdr } from '@/lib/format';
import { imageUrl } from '@/services/api';

export function CardImage({ src, alt, photocard }) {
  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-cream">
      {src ? (
        // Plain <img>: the optimizer cannot send the session cookie, and the
        // API already serves resized WebP.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={`size-full transition duration-300 group-hover:scale-[1.03] ${
            photocard ? 'object-cover' : 'object-contain p-2'
          }`}
        />
      ) : (
        <div className="grid size-full place-items-center border-2 border-dashed border-line p-3 text-center">
          <span className="font-accent text-sm italic text-muted-ink">No photo yet</span>
        </div>
      )}
    </div>
  );
}

export default function SpecimenCard({ item }) {
  const who = item.member?.name ?? item.unitName ?? 'Group';
  const value = formatIdr(item.valuation.valueIdr);

  return (
    <Link
      href={`/items/${item.id}`}
      className="group block rounded-card border border-line bg-surface p-2.5 shadow-card transition hover:-translate-y-1"
    >
      <div className="relative">
        <CardImage
          src={item.coverImageId && imageUrl(item.coverImageId)}
          alt=""
          photocard={item.category.slug === 'photocard'}
        />
        {item.isFavorite && (
          <span className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-surface text-coral shadow-card">
            <span aria-hidden="true">♥</span>
            <span className="sr-only">Favourite</span>
          </span>
        )}
        <span className="absolute bottom-2 left-2 rounded bg-butter px-2 py-0.5 text-[11px] font-semibold text-ink">
          {item.category.name}
        </span>
      </div>
      <div className="px-1 pb-1 pt-3">
        <ArchiveLabel className="!text-[10px]">{catalogLabel(item.catalogNo)}</ArchiveLabel>
        <h3 className="truncate font-display font-semibold text-navy">{item.name}</h3>
        <p className="truncate text-sm text-muted-ink">
          {item.group.name} · {who}
        </p>
        {value && (
          <p className="mt-1 font-display text-sm font-medium">
            {value}
            {item.valuation.confidence === 'STALE' && (
              <span className="ml-1 font-body text-xs font-normal text-muted-ink">(stale)</span>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}
