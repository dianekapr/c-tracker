'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { apiPost } from '@/services/api';

// Groups for a form, plus "add new" actions that select what they create.
export function useTaxonomy(initialGroups, values, setValues) {
  const toast = useToast();
  const [groups, setGroups] = useState(initialGroups);

  async function create(path, name, apply) {
    const { ok, body, message } = await apiPost(path, { name });
    if (!ok) {
      toast(message, 'error');
      return false;
    }
    apply(body.data);
    return true;
  }

  const createGroup = (name) =>
    create('/groups', name, (made) => {
      setGroups((list) => [...list, { ...made, members: [], eras: [] }]);
      setValues((v) => ({ ...v, groupId: made.id, memberId: '', eraId: '' }));
    });
  const createChild = (kind, field) => (name) =>
    create(`/groups/${values.groupId}/${kind}`, name, (made) => {
      setGroups((list) =>
        list.map((g) => (g.id === values.groupId ? { ...g, [kind]: [...g[kind], made] } : g)),
      );
      setValues((v) => ({ ...v, [field]: made.id }));
    });

  return {
    groups,
    group: groups.find((g) => g.id === values.groupId),
    createGroup,
    createMember: createChild('members', 'memberId'),
    createEra: createChild('eras', 'eraId'),
  };
}
