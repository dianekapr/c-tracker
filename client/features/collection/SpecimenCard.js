import Link from 'next/link';
import ActivityTag from '@/components/ui/ActivityTag';
import CategoryTag from '@/components/ui/CategoryTag';
import EmptySleeve from '@/components/ui/EmptySleeve';
import { HeartIcon } from '@/components/ui/Icons';
import { CONDITION_LABELS, formatIdr } from '@/lib/format';
import { categoryColor } from '@/lib/palette';
import { imageUrl } from '@/services/api';

// A 2:3 picture on a mat.
// The mat takes the category's colour.
export function CardImage({ src, alt, category }) {
  const photocard = category === 'photocard';
  return (
    <div className={`rounded-xl p-2 ${categoryColor(category).mat}`}>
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
      className="group flex flex-col rounded-3xl p-1.5 transition duration-200 hover:-translate-y-1 hover:bg-surface/70"
    >
      <div className="relative">
        {item.isFavorite && (
          <span className="absolute right-3 top-3 z-10 rounded-full bg-surface/80 p-1.5 text-coral backdrop-blur">
            <HeartIcon filled className="size-4" />
            <span className="sr-only">Favourite</span>
          </span>
        )}
        <CardImage
        src={item.coverImageId && imageUrl(item.coverImageId)}
        alt=""
        category={item.category.slug}
      />
      </div>
      {/* Tags overlap the bottom edge of the mat. */}
      <div className="relative -mt-2.5 ml-1 flex flex-wrap gap-1 self-start">
        <CategoryTag category={item.category} className="shadow-card ring-2 ring-surface" />
        <ActivityTag activity={item.activity} className="shadow-card ring-2 ring-surface" />
      </div>

      <div className="flex flex-1 flex-col px-1 pt-2">
        <h3 className="line-clamp-2 break-words font-display text-base font-semibold leading-snug text-navy">
          {item.name}
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted-ink">
          {item.group.name} · {who}
        </p>
        {(value || item.condition !== 'UNSPECIFIED') && (
          <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 pt-2">
            {value && (
              <span className="font-display text-sm text-teal-ink">
                {value}
                {item.valuation.confidence === 'STALE' && (
                  <span className="ml-1 font-body text-xs text-muted-ink">(stale)</span>
                )}
              </span>
            )}
            {item.condition !== 'UNSPECIFIED' && (
              <span className="text-[11px] text-muted-ink">{CONDITION_LABELS[item.condition]}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
