import WishlistDetail from '@/features/wishlist/WishlistDetail';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Wish');

export default function Page() {
  return <WishlistDetail />;
}
