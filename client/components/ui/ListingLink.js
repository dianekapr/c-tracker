import { describeListingLink } from '@/lib/listing-link';

// The marketplace is left out when the line above already names it; a shop name stays.
export default function ListingLink({ url, source }) {
  const { title, site } = describeListingLink(url);
  const [market, shop] = site.split(' · ');
  const where = market === source ? shop : site;
  return (
    <p className="mt-1 text-sm">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="line-clamp-2 break-words font-semibold text-navy underline"
      >
        {title}
      </a>
      {where && <span className="block break-words text-xs text-muted-ink">{where}</span>}
    </p>
  );
}
