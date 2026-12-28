// Solo work belongs to one member. A soloist, or a group with no members on
// file, needs none.
export function activityProblem({ activity, memberId }, group) {
  if (activity === 'SOLO' && !memberId && !group.isSoloist && group._count.members) {
    return ['memberId', 'Choose whose solo activity this is'];
  }
  return null;
}

// `found` is the group's unit matching `unitId`, or empty when it has none such.
export function unitProblem({ unitId, memberId }, found) {
  if (!unitId) return null;
  const [unit] = found;
  if (!unit) return ['unitId', 'That unit is not in this group'];
  const listed = unit.members;
  if (memberId && listed.length && !listed.some((entry) => entry.memberId === memberId)) {
    return ['memberId', 'That member is not in this unit'];
  }
  return null;
}
