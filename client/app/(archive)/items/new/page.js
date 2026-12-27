import ItemEditor from '@/features/item/ItemEditor';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Add a collection');

export default function NewItemPage() {
  return <ItemEditor />;
}
