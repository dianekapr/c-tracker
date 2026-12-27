import DashboardView from '@/features/dashboard/DashboardView';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Dashboard');

export default function Page() {
  return <DashboardView />;
}
