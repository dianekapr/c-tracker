// One family of line icons: 24px grid, 1.75 stroke, round joins.
const icon = (paths) =>
  function Icon({ className = 'size-5', filled = false }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        {paths}
      </svg>
    );
  };

export const HomeIcon = icon(<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z" />);
export const BinderIcon = icon(
  <>
    <rect x="5" y="3" width="15" height="18" rx="2" />
    <path d="M9 3v18M3 8h4M3 16h4" />
  </>,
);
export const HeartIcon = icon(<path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 20.500 9c0 6-8.500 11-8.500 11Z" />);
export const ChartIcon = icon(<path d="M4 4v16h16M8.500 16v-4M13 16V8M17.500 16v-6" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="6.500" />
    <path d="m20 20-4.200-4.200" />
  </>,
);
export const SlidersIcon = icon(<path d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5" />);
export const ChevronIcon = icon(<path d="m6 9 6 6 6-6" />);
export const CheckIcon = icon(<path d="m5 12.500 4.500 4.500L19 7.500" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const BackIcon = icon(<path d="M19 12H5m6-6-6 6 6 6" />);
export const SignOutIcon = icon(<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />);
