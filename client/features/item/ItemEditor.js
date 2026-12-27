'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import EmptyState from '@/components/ui/EmptyState';
import { useApi } from '@/hooks/useApi';
import { BUTTON } from '@/lib/styles';
import ItemForm from './ItemForm';
import { t } from '@/lib/i18n';

// Loads what the form needs, then mounts it once with complete initial values.
export default function ItemEditor() {
  const { id } = useParams();
  const categories = useApi('/categories');
  const groups = useApi('/groups');
  // With no id (a new item) this request is a harmless health check.
  const item = useApi(id ? `/items/${id}` : '/health/live');
  const error = categories.error || groups.error || item.error;

  if (error) {
    return (
      <EmptyState title={t('The form would not open')} line={error}>
        <Link href="/collection" className={BUTTON.secondary}>
          {t('Back to the shelves')}
        </Link>
      </EmptyState>
    );
  }
  if (!categories.data || !groups.data || !item.data) {
    return <div className="h-96 animate-pulse rounded-card bg-surface" role="status" aria-label={t('Loading')} />;
  }
  return (
    <ItemForm
      key={id ?? 'new'}
      item={id ? item.data : null}
      categories={categories.data}
      initialGroups={groups.data}
    />
  );
}
