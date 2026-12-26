import { categoryColor } from '@/lib/palette';

// A paper tag naming the category.
export default function CategoryTag({ category, className = '' }) {
  const { dot, tag } = categoryColor(category.slug);
  return (
    <span className={`inline-flex max-w-full rounded-r-full rounded-l-[3px] bg-surface ${className}`}>
      <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-[inherit] py-0.5 pl-2 pr-2.5 text-[11px] font-semibold text-ink ${tag}`}>
        <span className={`size-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
        <span className="truncate">{category.name}</span>
      </span>
    </span>
  );
}
