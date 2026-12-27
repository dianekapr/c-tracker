import { categoryColor } from '@/lib/palette';
import { t } from '@/lib/i18n';

// A paper tag naming the category.
export default function CategoryTag({ category, className = '' }) {
  const { tag } = categoryColor(category.slug);
  return (
    <span className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tag} ${className}`}>
      <span className="truncate">{t(category.name)}</span>
    </span>
  );
}
