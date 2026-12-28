// The server's idea of "the same name": capitals and spacing do not count.
export const nameKey = (name) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

// A sub-unit is usually named after its group: "EXO-SC", "NCT 127". Returns the
// name in `parents` that `name` starts with that way, or undefined.
export const parentNameOf = (name, parents) =>
  parents.find((parent) => {
    const key = nameKey(parent);
    const own = nameKey(name);
    return key.length > 1 && own.startsWith(key) && /^[\s\p{Pd}]/u.test(own.slice(key.length));
  });

// The member of `group` that a directory entry means, if it is on file.
export const findMember = (group, { id, latinName }) =>
  group.members.find((member) => member.mbid === id) ??
  group.members.find((member) => nameKey(member.name) === nameKey(latinName));
