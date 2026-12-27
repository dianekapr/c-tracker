import AcquireForm from '@/features/wishlist/AcquireForm';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Move to collection');

export default function Page() {
  return <AcquireForm />;
}
