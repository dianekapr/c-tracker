import StarMark from './StarMark';

// Stands in for a missing photo.
export default function EmptySleeve({ className = '' }) {
  return (
    <div className={`relative grid size-full place-items-center ${className}`}>
      <StarMark className="size-9 text-white drop-shadow" />
      <span className="sr-only">No photo yet</span>
    </div>
  );
}
