import { Suspense } from 'react';
import WishlistView from '@/features/wishlist/WishlistView';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Wishlist');

export default function WishlistPage() {
  return (
    <Suspense>
      <WishlistView />
    </Suspense>
  );
}
