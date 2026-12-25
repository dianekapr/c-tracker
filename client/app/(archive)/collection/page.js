import { Suspense } from 'react';
import CollectionView from '@/features/collection/CollectionView';

export const metadata = { title: 'Collection · Collection Archive' };

export default function CollectionPage() {
  return (
    <Suspense>
      <CollectionView />
    </Suspense>
  );
}
