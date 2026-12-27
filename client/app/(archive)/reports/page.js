import ReportsView from '@/features/reports/ReportsView';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Reports');

export default function Page() {
  return <ReportsView />;
}
