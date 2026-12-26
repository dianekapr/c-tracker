// Solo work belongs to one member. A soloist, or a group with no members on
// file, needs none.
export function activityProblem({ activity, memberId }, group) {
  if (activity === 'SOLO' && !memberId && !group.isSoloist && group._count.members) {
    return ['memberId', 'Choose whose solo activity this is'];
  }
  return null;
}
