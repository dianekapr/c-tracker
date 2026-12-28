import StarMark from './StarMark';
import { t } from '@/lib/i18n';

// Stands in for a missing photo.
export default function EmptySleeve({ className = '' }) {
  return (
    <div className={`relative grid size-full place-items-center ${className}`}>
      <StarMark className="size-9 text-sleeve-mark drop-shadow" />
      <span className="sr-only">{t('No photo yet')}</span>
    </div>
  );
}
