'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { apiGet, apiPatch, apiPost } from '@/services/api';
import { t } from '@/lib/i18n';

// The server's idea of "the same name": capitals and spacing do not count.
const nameKey = (name) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const same = (a) => (b) => nameKey(b.name) === nameKey(a);

// Groups for a form, plus "add new" actions that select what they create.
export function useTaxonomy(initialGroups, values, setValues) {
  const toast = useToast();
  const [groups, setGroups] = useState(initialGroups);

  // The catalog is shared, so a name may have been added elsewhere since this
  // form loaded. The server refuses the copy; this fetches the one on file.
  async function reload() {
    const { ok, body } = await apiGet('/groups');
    if (!ok) return [];
    setGroups(body.data);
    return body.data;
  }

  const createChild = (kind, field) => async (name) => {
    const { ok, status, body, message } = await apiPost(`/groups/${values.groupId}/${kind}`, { name });
    let made = body?.data;
    if (ok) {
      setGroups((list) =>
        list.map((g) => (g.id === values.groupId ? { ...g, [kind]: [...g[kind], made] } : g)),
      );
    } else if (status === 409) {
      made = (await reload()).find((g) => g.id === values.groupId)?.[kind].find(same(name));
    }
    if (!made) return fail(message);
    setValues((v) => ({ ...v, [field]: made.id }));
    return true;
  };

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
      const { ok, status, body, message } = await apiPost('/groups', { name, ...about });
      if (ok) group = { ...body.data, members: [], eras: [] };
      else if (status === 409) group = (await reload()).find(same(name));
      if (!group) return fail(message);
    }

    const members = [...group.members];
    const failed = [];
    for (const member of wanted) {
      if (members.some(same(member.name))) continue;
      const { ok, status, body } = await apiPost(`/groups/${group.id}/members`, member);
      if (ok) members.push(body.data);
      else {
        const found =
          status === 409 && (await reload()).find((g) => g.id === group.id)?.members.find(same(member.name));
        if (found) members.push(found);
        else failed.push(member.name);
      }
    }
    if (failed.length) toast(t('Not added: {names}', { names: failed.join(', ') }), 'error');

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
  async function addEra(title, member, list = groups) {
    const group = list.find((g) => g.id === values.groupId);
    const memberId = member?.id ?? null;
    let name = title;
    let era = group.eras.find(same(name));
    if (era && era.memberId !== memberId) {
      // Two releases share a title: tell them apart by who made them.
      name = `${title.slice(0, 50)} (${member?.name.slice(0, 25) ?? 'group'})`;
      era = group.eras.find(same(name));
    }
    if (!era) {
      const { ok, status, body, message } = await apiPost(`/groups/${group.id}/eras`, { name, memberId });
      // Added elsewhere meanwhile: choose again from the fresh list.
      if (status === 409 && list === groups) return addEra(title, member, await reload());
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
