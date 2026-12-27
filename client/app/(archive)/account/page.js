import AccountView from '@/features/account/AccountView';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Account');

export default function Page() {
  return <AccountView />;
}
