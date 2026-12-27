import { Suspense } from 'react';
import CollectionView from '@/features/collection/CollectionView';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Collection');

export default function CollectionPage() {
  return (
    <Suspense>
      <CollectionView />
    </Suspense>
  );
}
