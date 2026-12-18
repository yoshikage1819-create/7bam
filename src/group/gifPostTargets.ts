// Posting one GIF to several Groups at once (choosing them: postTargets.ts),
// and naming it when it is saved on the phone. Each Group gets its own post
// (own id and own copy of the picture), so nothing on the server changes.

export type GroupChoice = { id: string; name: string };

// The Groups to show as choices: the one on screen first, then the others.
export function postTargetChoices(groups: readonly GroupChoice[], currentId: string, currentName: string) {
  const current = groups.find((group) => group.id === currentId) ?? { id: currentId, name: currentName };
  return [current, ...groups.filter((group) => group.id !== currentId)];
}

// Posts to each chosen Group in turn, skipping the ones already done, so a
// retry after a failure only sends what is missing. postIdFor keeps one id
// per Group across retries, which makes a repeated send harmless.
export async function postToGroups(
  upload: (groupId: string, postId: string) => Promise<unknown>,
  targets: readonly string[],
  posted: readonly string[],
  postIdFor: (groupId: string) => string,
) {
  const done = [...posted];
  const failed: { error: unknown; groupId: string }[] = [];
  for (const groupId of targets) {
    if (done.includes(groupId)) continue;
    try {
      await upload(groupId, postIdFor(groupId));
      done.push(groupId);
    } catch (error) {
      failed.push({ error, groupId });
    }
  }
  return { failed, posted: done };
}

const two = (value: number) => String(value).padStart(2, '0');

// 7bam-20261218-1342.gif, in the phone's own clock.
export function gifFileName(date: Date) {
  const day = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}`;
  return `7bam-${day}-${two(date.getHours())}${two(date.getMinutes())}.gif`;
}
