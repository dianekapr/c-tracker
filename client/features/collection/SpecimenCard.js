import Link from 'next/link';
import CategoryTag from '@/components/ui/CategoryTag';
import EmptySleeve from '@/components/ui/EmptySleeve';
import { HeartIcon } from '@/components/ui/Icons';
import { CONDITION_LABELS, catalogLabel, formatIdr } from '@/lib/format';
import { imageUrl } from '@/services/api';

// A 2:3 picture on a cream mat.
export function CardImage({ src, alt, photocard }) {
  return (
    <div className="rounded-xl bg-cream p-2">
      <div className="aspect-[2/3] overflow-hidden rounded-lg">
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

export default function SpecimenCard({ item }) {
  const who = item.member?.name ?? item.unitName ?? 'Group';
  const value = formatIdr(item.valuation.valueIdr);

  return (
    <Link
      href={`/items/${item.id}`}
      className="group flex flex-col rounded-card border border-line bg-surface p-2.5 shadow-card transition duration-200 hover:-translate-y-1 hover:border-dusty hover:shadow-lift"
    >
      <div className="flex h-6 items-center justify-between gap-2 px-1 pb-1.5">
        <span className="eyebrow font-display text-dusty-ink">{catalogLabel(item.catalogNo)}</span>
        {item.isFavorite && (
          <span className="text-coral">
            <HeartIcon filled className="size-4" />
            <span className="sr-only">Favourite</span>
          </span>
        )}
      </div>
      <CardImage
        src={item.coverImageId && imageUrl(item.coverImageId)}
        alt=""
        photocard={item.category.slug === 'photocard'}
      />
      {/* The tag is stuck across the bottom edge of the mat. */}
      <CategoryTag category={item.category} className="relative -mt-2.5 ml-1 self-start shadow-card" />

      <div className="flex flex-1 flex-col px-1 pt-2">
        <h3 className="line-clamp-2 break-words font-display text-base font-semibold leading-snug text-navy">
          {item.name}
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted-ink">
          {item.group.name} · {who}
        </p>
        <div className="mt-auto pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-t border-dashed border-line-strong/40 pt-2">
            {value ? (
              <span className="font-display text-sm font-semibold">
                {value}
                {item.valuation.confidence === 'STALE' && (
                  <span className="ml-1 font-body text-xs font-normal text-muted-ink">(stale)</span>
                )}
              </span>
            ) : (
              <span className="font-accent text-xs italic text-muted-ink">No estimate yet</span>
            )}
            <span className="text-[11px] text-muted-ink">{CONDITION_LABELS[item.condition]}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
