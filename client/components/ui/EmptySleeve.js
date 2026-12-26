import StarMark from './StarMark';

// Stands in for a missing photo.
export default function EmptySleeve({ className = '' }) {
  return (
    <div className={`flex size-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-ocean/50 bg-surface/60 p-3 text-center ${className}`}>
      <StarMark className="size-6 text-coral" />
      <span className="font-accent text-sm italic text-muted-ink">No photo yet</span>
    </div>
  );
}
