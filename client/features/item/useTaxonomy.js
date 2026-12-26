'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { apiPatch, apiPost } from '@/services/api';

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

  const same = (a) => (b) => b.name.toLowerCase() === a.toLowerCase();
  const sorted = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
  const replace = (group) => setGroups((list) => sorted([...list.filter((g) => g.id !== group.id), group]));
  const fail = (message) => {
    toast(message, 'error');
    return false;
  };

  // A group from the artist directory, with its members. A group that already
  // exists is chosen instead, and only the members it lacks are added.
  async function addGroup(name, wanted = [], about = {}) {
    let group = groups.find(same(name));
    if (!group) {
      const { ok, body, message } = await apiPost('/groups', { name, ...about });
      if (!ok) return fail(message);
      group = { ...body.data, members: [], eras: [] };
    }

    const members = [...group.members];
    const failed = [];
    for (const member of wanted) {
      if (members.some(same(member.name))) continue;
      const { ok, body } = await apiPost(`/groups/${group.id}/members`, member);
      if (ok) members.push(body.data);
      else failed.push(member.name);
    }
    if (failed.length) toast(`Not added: ${failed.join(', ')}`, 'error');

    replace({ ...group, members: sorted(members) });
    setValues((v) => ({
      ...v,
      groupId: group.id,
      memberId: '',
      eraId: '',
      activity: group.isSoloist ? 'SOLO' : 'GROUP',
    }));
    return true;
  }

  // An era or album, chosen if it is already on file. `member` marks a solo release.
  async function addEra(title, member) {
    const group = groups.find((g) => g.id === values.groupId);
    const memberId = member?.id ?? null;
    let name = title;
    let era = group.eras.find(same(name));
    if (era && era.memberId !== memberId) {
      // Two releases share a title: tell them apart by who made them.
      name = `${title.slice(0, 50)} (${member?.name.slice(0, 25) ?? 'group'})`;
      era = group.eras.find(same(name));
    }
    if (!era) {
      const { ok, body, message } = await apiPost(`/groups/${group.id}/eras`, { name, memberId });
      if (!ok) return fail(message);
      era = body.data;
      replace({ ...group, eras: sorted([...group.eras, era]) });
    }
    setValues((v) => ({ ...v, eraId: era.id, releaseName: title }));
    return true;
  }

  // Remembers which directory artist a group or member is, for next time.
  async function link(kind, record, mbid) {
    const path = kind === 'group' ? `/groups/${record.id}` : `/members/${record.id}`;
    const { ok } = await apiPatch(path, { name: record.name, mbid });
    if (!ok) return;
    setGroups((list) =>
      list.map((g) => {
        if (kind === 'group') return g.id === record.id ? { ...g, mbid } : g;
        return { ...g, members: g.members.map((m) => (m.id === record.id ? { ...m, mbid } : m)) };
      }),
    );
  }

  return {
    groups,
    addGroup,
    addEra,
    link,
    group: groups.find((g) => g.id === values.groupId),
    createMember: createChild('members', 'memberId'),
  };
}
