'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { apiGet, apiPatch, apiPost } from '@/services/api';
import { t } from '@/lib/i18n';
import { findMember, nameKey } from './unit-names';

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

  // Adds the members the group lacks and returns its full list.
  async function addMembers(group, wanted) {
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
    return sorted(members);
  }

  // A new sub-unit, or the one already on file under that name.
  async function createUnit(group, name, memberIds, mbid) {
    const { ok, status, body, message } = await apiPost(`/groups/${group.id}/units`, { name, memberIds, mbid });
    let unit = body?.data;
    if (!ok && status === 409) {
      unit = (await reload()).find((g) => g.id === group.id)?.units.find(same(name));
    }
    if (!unit) {
      fail(message);
      return null;
    }
    setGroups((list) =>
      list.map((g) =>
        g.id === group.id ? { ...g, units: sorted([...g.units.filter((u) => u.id !== unit.id), unit]) } : g,
      ),
    );
    return unit;
  }

  const chooseUnit = (groupId, unitId) =>
    setValues((v) => ({ ...v, groupId, activity: 'UNIT', unitId, memberId: '', eraId: '' }));

  async function addUnit(name, memberIds, mbid) {
    const unit = await createUnit(groups.find((g) => g.id === values.groupId), name, memberIds, mbid);
    if (unit) chooseUnit(values.groupId, unit.id);
    return Boolean(unit);
  }

  // A directory sub-unit, filed under its main group instead of beside it.
  async function addAsUnit(group, name, wanted, mbid) {
    const members = await addMembers(group, wanted);
    const full = { ...group, members };
    replace(full);
    const ids = wanted.map((member) => findMember(full, { id: member.mbid, latinName: member.name })?.id);
    const unit = await createUnit(full, name, ids.filter(Boolean), mbid);
    if (unit) chooseUnit(group.id, unit.id);
    return Boolean(unit);
  }

  async function updateUnit(unit, memberIds) {
    const { ok, body, message } = await apiPatch(`/units/${unit.id}`, { name: unit.name, memberIds });
    if (!ok) return fail(message);
    setGroups((list) =>
      list.map((g) => ({ ...g, units: g.units.map((u) => (u.id === unit.id ? body.data : u)) })),
    );
    setValues((v) => (v.memberId && memberIds.length && !memberIds.includes(v.memberId) ? { ...v, memberId: '' } : v));
    return true;
  }

  // A group from the artist directory, with its members. A group that already
  // exists is chosen instead, and only the members it lacks are added.
  async function addGroup(name, wanted = [], about = {}) {
    let group = groups.find(same(name));
    if (!group) {
      const { ok, status, body, message } = await apiPost('/groups', { name, ...about });
      if (ok) group = { ...body.data, members: [], eras: [], units: [] };
      else if (status === 409) group = (await reload()).find(same(name));
      if (!group) return fail(message);
    }

    const members = await addMembers(group, wanted);
    replace({ ...group, members });
    setValues((v) => ({
      ...v,
      groupId: group.id,
      memberId: '',
      unitId: '',
      eraId: '',
      activity: group.isSoloist ? 'SOLO' : 'GROUP',
    }));
    return true;
  }

  // An era or album, chosen if it is already on file. `member` marks a solo
  // release and `unit` a sub-unit's.
  async function addEra(title, member, unit, list = groups) {
    const group = list.find((g) => g.id === values.groupId);
    const owner = { memberId: member?.id ?? null, unitId: unit?.id ?? null };
    const theirs = (era) => era.memberId === owner.memberId && era.unitId === owner.unitId;
    let name = title;
    let era = group.eras.find(same(name));
    if (era && !theirs(era)) {
      // Two releases share a title: tell them apart by who made them.
      name = `${title.slice(0, 50)} (${(member ?? unit)?.name.slice(0, 25) ?? 'group'})`;
      era = group.eras.find(same(name));
    }
    if (!era) {
      const { ok, status, body, message } = await apiPost(`/groups/${group.id}/eras`, { name, ...owner });
      // Added elsewhere meanwhile: choose again from the fresh list.
      if (status === 409 && list === groups) return addEra(title, member, unit, await reload());
      if (!ok) return fail(message);
      era = body.data;
      replace({ ...group, eras: sorted([...group.eras, era]) });
    }
    setValues((v) => ({ ...v, eraId: era.id, releaseName: title }));
    return true;
  }

  // Remembers which directory artist a group, member or unit is, for next time.
  async function link(kind, record, mbid) {
    const path = `/${kind}s/${record.id}`;
    const { ok } = await apiPatch(path, { name: record.name, mbid });
    if (!ok) return;
    const set = (entry) => (entry.id === record.id ? { ...entry, mbid } : entry);
    setGroups((list) =>
      list.map((g) => (kind === 'group' ? set(g) : { ...g, [`${kind}s`]: g[`${kind}s`].map(set) })),
    );
  }

  return {
    groups,
    addGroup,
    addUnit,
    addAsUnit,
    updateUnit,
    addEra,
    link,
    group: groups.find((g) => g.id === values.groupId),
    createMember: createChild('members', 'memberId'),
  };
}
