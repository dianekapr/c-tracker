import StarMark from './StarMark';

// Stands in for a missing photo.
export default function EmptySleeve({ className = '' }) {
  return (
    <div className={`flex size-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong/60 p-3 text-center ${className}`}>
      <StarMark className="size-4 text-dusty" />
      <span className="font-accent text-sm italic text-muted-ink">No photo yet</span>
    </div>
  );
}
