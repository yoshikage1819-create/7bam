// Icons that were set before "one icon per person" still belong to one Group
// only, so the same person looks different from Group to Group. Nothing here
// touches React, so it can be tested directly.

import type { GroupApi } from './groupApi';

type IconApi = Pick<GroupApi, 'getPhotoUrls' | 'getProfile' | 'listMembers' | 'setProfileAvatar'>;

// The JPEG behind a signed URL as a data URI; undefined when it cannot be read.
export async function readJpegDataUri(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(url);
    if (!response.ok) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
    let binary = '';
    const chunk = 0x8000;
    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
    }
    return `data:image/jpeg;base64,${btoa(binary)}`;
  } catch {
    return undefined;
  }
}

// When the person has no icon of their own yet but has one in a Group, that
// icon becomes their icon in every Group. The Groups are looked at in the
// given order (the Group on screen first). Resolves to the new Storage path,
// or undefined when there was nothing to do. Afterwards the profile has an
// icon, so this does its work once per person.
export async function unifyOldIcon(
  api: IconApi,
  groupIds: readonly string[],
  memberId: string,
  readJpeg: (url: string) => Promise<string | undefined> = readJpegDataUri,
): Promise<string | undefined> {
  const profile = await api.getProfile();
  if (!profile || profile.avatarPath) return undefined;
  for (const groupId of groupIds) {
    const members = await api.listMembers(groupId);
    const oldPath = members.find((member) => member.memberId === memberId)?.avatarPath;
    if (!oldPath) continue;
    const url = (await api.getPhotoUrls([oldPath]))[oldPath];
    const jpeg = url ? await readJpeg(url) : undefined;
    if (jpeg) return api.setProfileAvatar(jpeg);
  }
  return undefined;
}
