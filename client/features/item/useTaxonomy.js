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

  const createChild = (kind, field) => (name) =>
    create(`/groups/${values.groupId}/${kind}`, name, (made) => {
      setGroups((list) =>
        list.map((g) => (g.id === values.groupId ? { ...g, [kind]: [...g[kind], made] } : g)),
      );
      setValues((v) => ({ ...v, [field]: made.id }));
    });

  // A group from the artist directory, with its members. A group that already
  // exists is chosen instead, and only the members it lacks are added.
  async function addGroup(name, memberNames) {
    const same = (a) => (b) => b.name.toLowerCase() === a.toLowerCase();
    let group = groups.find(same(name));
    if (!group) {
      const { ok, body, message } = await apiPost('/groups', { name });
      if (!ok) {
        toast(message, 'error');
        return false;
      }
      group = { ...body.data, members: [], eras: [] };
    }

    const members = [...group.members];
    const failed = [];
    for (const memberName of memberNames) {
      if (members.some(same(memberName))) continue;
      const { ok, body } = await apiPost(`/groups/${group.id}/members`, { name: memberName });
      if (ok) members.push(body.data);
      else failed.push(memberName);
    }
    if (failed.length) toast(`Not added: ${failed.join(', ')}`, 'error');

    const saved = { ...group, members: members.sort((a, b) => a.name.localeCompare(b.name)) };
    setGroups((list) => [...list.filter((g) => g.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));
    setValues((v) => ({ ...v, groupId: saved.id, memberId: '', eraId: '' }));
    return true;
  }

  return {
    groups,
    addGroup,
    group: groups.find((g) => g.id === values.groupId),
    createMember: createChild('members', 'memberId'),
    createEra: createChild('eras', 'eraId'),
  };
}
