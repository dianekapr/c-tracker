import WishlistForm from '@/features/wishlist/WishlistForm';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Add a wish');

export default function Page() {
  return <WishlistForm />;
}
