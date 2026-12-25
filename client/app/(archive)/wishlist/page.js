import { Suspense } from 'react';
import WishlistView from '@/features/wishlist/WishlistView';

export const metadata = { title: 'Wishlist · Collection Archive' };

export default function WishlistPage() {
  return (
    <Suspense>
      <WishlistView />
    </Suspense>
  );
}
