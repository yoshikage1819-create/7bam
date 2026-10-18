// Where one photo is posted: the Group on screen first, then the person's
// other Groups. Each Group gets its own post (own id, own Storage object),
// so a retry sends only the Groups that have not taken the photo yet.

import type { GroupSummary } from './groupApiMapping';

// The Group on screen first, the others in the order of the list.
export function orderPostTargets(
  groups: readonly GroupSummary[],
  currentGroupId: string,
): GroupSummary[] {
  const current = groups.filter((group) => group.id === currentGroupId);
  return [...current, ...groups.filter((group) => group.id !== currentGroupId)];
}

// Selecting or unselecting one Group; the last selected one stays, so a
// post always has somewhere to go. Groups already posted to stay as they are.
export function toggleTarget(
  selected: readonly string[],
  groupId: string,
  posted: readonly string[],
): string[] {
  if (posted.includes(groupId)) return [...selected];
  if (!selected.includes(groupId)) return [...selected, groupId];
  return selected.length > 1 ? selected.filter((id) => id !== groupId) : [...selected];
}

// The Groups still to post to, in the order they were selected.
export function pendingTargets(
  selected: readonly string[],
  posted: readonly string[],
): string[] {
  return selected.filter((id) => !posted.includes(id));
}
