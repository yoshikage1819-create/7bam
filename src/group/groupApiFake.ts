import { createSamplePhoto } from '../demo/photoSource.ts';
import { createPageDoodleLayer } from '../doodle/strokeSchema.ts';
import {
  createLocalBundledStickerPlacementId,
  createPageDecorationSnapshot,
  validatePageDecorationSnapshot,
  type BundledStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema.ts';
import { GroupApiError, isPushSubscriptionKeys, type GroupApi } from './groupApi.ts';
import { isReactionEmoji, reactionEmojis, type PostReaction } from './groupReactions.ts';
import {
  dataUriToJpegBytes,
  isUuid,
  type GroupApiErrorCode,
  type GroupAuthState,
  type GroupMember,
  type DmMessage,
  type DmPost,
  type DmThread,
  type GroupNotification,
  type GroupPost,
  type GroupZine,
  type GroupZinePage,
  type PostLayer,
} from './groupApiMapping.ts';

// In-memory stand-in for the Server so the Group screens can be previewed
// without a backend (EXPO_PUBLIC_7BAM_APP_MODE=group-preview). It mirrors the
// result shapes, error codes and rules of the SQL functions in
// supabase/migrations/20261010000000_create_group_sharing_demo.sql. State is
// lost on reload.
export type FakeGroupApiOptions = {
  // Delay before the other Members approve after the current user did.
  autoApproveMs?: number;
  createPhoto?: (seed: number) => string | undefined;
  // Artificial latency per call so loading states are visible.
  delayMs?: number;
  now?: () => number;
  // No Group yet: the first-run screens are shown.
  startEmpty?: boolean;
  // Nobody is signed in yet: the sign-in screens are shown.
  startSignedOut?: boolean;
};

// The only code the preview accepts for any email address.
export const fakeEmailCode = '123456';

export const fakeCurrentUserId = fixedUuid(1);
export const fakeGroupId = fixedUuid(0x10);

const dayMs = 86_400_000;
const lockLeaseMs = 60_000;
const maxDecorationChars = 300_000;
const maxLayerChars = 300_000;
const maxGroupsPerUser = 5;
const maxOpenInvites = 20;
const maxPostsPerDay = 10;
const inviteLifetimeMs = 7 * dayMs;
// 1x1 PNG used when no canvas can draw a sample photo.
const fallbackPhoto =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// Stands in for Storage's ETag: the same text gives the same value.
function textHash(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = (Math.imul(hash, 33) ^ text.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16);
}

type FakeGroup = {
  createdAtMs: number;
  iconPath?: string;
  id: string;
  members: GroupMember[];
  name: string;
  timezone: string;
};
type PageRow = {
  decoration: PageDecorationSnapshot;
  groupId: string;
  id: string;
  lockExpiresAtMs?: number;
  lockHolder?: string;
  position: number;
  postId: string;
  revision: number;
  zineId: string;
};
type ApprovalRow = {
  approvedAtMs: number;
  memberId: string;
  zineId: string;
  zineRevision: number;
};
type InviteRow = {
  claimed: boolean;
  expiresAtMs: number;
  groupId: string;
  token: string;
};
// A message about a post. postGroupId is kept so a taken-back post can still
// be named as one.
type FakeDm = {
  body: string;
  createdAtMs: number;
  id: string;
  postGroupId?: string;
  postId?: string;
  readAtMs?: number;
  recipientId: string;
  senderId: string;
};
type FakeState = {
  approvals: ApprovalRow[];
  dms: FakeDm[];
  groups: FakeGroup[];
  invites: InviteRow[];
  layers: PostLayer[];
  pages: PageRow[];
  photoSeeds: Map<string, number>;
  photos: Map<string, string>;
  posts: GroupPost[];
  notifications: GroupNotification[];
  reactions: PostReaction[];
  // Ids of posts that were taken back, so a repeated removal stays quiet.
  removedPostIds: Set<string>;
  zines: GroupZine[];
};

let sharedFake: GroupApi | undefined;

// One instance for the page lifetime, so every screen sees the same data.
// Opening the preview with ?preview=new starts with no Group at all, which
// shows the first-run screens (create a Group, then invite).
export function getFakeGroupApi(): GroupApi {
  const preview =
    typeof window !== 'undefined' && typeof window.location?.search === 'string'
      ? new URLSearchParams(window.location.search).get('preview')
      : null;
  // ?preview=signin also starts without a Group, like a first visit.
  sharedFake ??= createFakeGroupApi({
    startEmpty: preview === 'new' || preview === 'signin',
    startSignedOut: preview === 'signin',
  });
  return sharedFake;
}

export function createFakeGroupApi(options: FakeGroupApiOptions = {}): GroupApi {
  const {
    autoApproveMs = 2000,
    createPhoto = createSamplePhoto,
    delayMs = 150,
    now = () => Date.now(),
    startEmpty = false,
    startSignedOut = false,
  } = options;
  let authState: GroupAuthState = startSignedOut
    ? { status: 'signed-out' }
    : { guest: true, status: 'signed-in' };
  let pendingEmail: string | undefined;
  const pushEndpoints = new Set<string>();
  const state: FakeState = startEmpty
    ? {
        approvals: [],
        dms: [],
        groups: [],
        invites: [],
        layers: [],
        pages: [],
        photoSeeds: new Map(),
        notifications: [],
        photos: new Map(),
        posts: [],
        reactions: [],
        removedPostIds: new Set(),
        zines: [],
      }
    : createSeed(now());
  const requireSignedIn = () => {
    if (authState.status === 'signed-out') fail('SIGNED_OUT');
  };
  const slotFor = (group: FakeGroup) => slotAt(group.timezone, now());

  async function run<T>(work: () => T): Promise<T> {
    if (delayMs > 0) await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    return work();
  }

  const fail = (code: GroupApiErrorCode): never => {
    throw new GroupApiError(code);
  };
  // Messages: the current user and one other person who share a Group.
  const otherOf = (message: FakeDm) =>
    message.senderId === fakeCurrentUserId
      ? message.recipientId
      : message.recipientId === fakeCurrentUserId
        ? message.senderId
        : undefined;
  const sharesGroup = (otherId: string) =>
    state.groups.some(
      (group) =>
        group.members.some((member) => member.memberId === fakeCurrentUserId) &&
        group.members.some((member) => member.memberId === otherId),
    );
  const memberAnywhere = (memberId: string) =>
    state.groups
      .flatMap((group) => group.members)
      .find((member) => member.memberId === memberId);
  const dmPostOf = (message: FakeDm): DmPost | undefined => {
    if (message.postId === undefined || message.postGroupId === undefined) return undefined;
    const post = state.posts.find((candidate) => candidate.id === message.postId);
    const removed = !post || state.removedPostIds.has(message.postId);
    return {
      groupId: message.postGroupId,
      id: message.postId,
      removed,
      ...(post && !removed ? { objectPath: post.objectPath } : {}),
    };
  };
  const toDmMessage = (message: FakeDm): DmMessage => {
    const post = dmPostOf(message);
    return {
      body: message.body,
      createdAt: toIso(message.createdAtMs),
      fromMe: message.senderId === fakeCurrentUserId,
      id: message.id,
      ...(post ? { post } : {}),
    };
  };
  const requireGroup = (groupId: string) =>
    state.groups.find((group) => group.id === groupId) ?? fail('NOT_FOUND');
  const requireZine = (zineId: string) => {
    const zine = state.zines.find((candidate) => candidate.id === zineId) ?? fail('NOT_FOUND');
    return { group: requireGroup(zine.groupId), zine };
  };
  const requirePage = (pageId: string) => {
    const page = state.pages.find((candidate) => candidate.id === pageId) ?? fail('NOT_FOUND');
    return { page, zine: requireZine(page.zineId).zine };
  };
  const todayFor = (group: FakeGroup) => localDateIn(group.timezone, now());
  const lockIsLive = (page: PageRow) =>
    page.lockHolder !== undefined && (page.lockExpiresAtMs ?? 0) > now();

  function toLockFields(page: PageRow) {
    return page.lockHolder === undefined
      ? {}
      : {
          lockExpiresAt: toIso(page.lockExpiresAtMs ?? now()),
          lockHolder: page.lockHolder,
        };
  }

  function countApprovals(zine: GroupZine, group: FakeGroup) {
    const approved = state.approvals.filter(
      (row) =>
        row.zineId === zine.id &&
        row.zineRevision === zine.revision &&
        group.members.some((member) => member.memberId === row.memberId),
    ).length;
    return { approved, required: group.members.length };
  }

  function upsertApproval(zine: GroupZine, memberId: string) {
    const existing = state.approvals.find(
      (row) => row.zineId === zine.id && row.memberId === memberId,
    );
    if (existing) {
      existing.zineRevision = zine.revision;
      existing.approvedAtMs = now();
    } else {
      state.approvals.push({
        approvedAtMs: now(),
        memberId,
        zineId: zine.id,
        zineRevision: zine.revision,
      });
    }
  }

  function completeIfApproved(zine: GroupZine, group: FakeGroup) {
    const { approved, required } = countApprovals(zine, group);
    if (zine.status !== 'editing' || required === 0 || approved < required) return;
    zine.status = 'completed';
    zine.completedAt = toIso(now());
    for (const page of state.pages) {
      if (page.zineId === zine.id) {
        delete page.lockHolder;
        delete page.lockExpiresAtMs;
      }
    }
  }

  // Stands in for the other Members so a solo preview can reach "completed".
  function scheduleOtherApprovals(zineId: string, revision: number) {
    setTimeout(() => {
      const zine = state.zines.find((candidate) => candidate.id === zineId);
      const group = zine && state.groups.find((candidate) => candidate.id === zine.groupId);
      if (!zine || !group || zine.status !== 'editing' || zine.revision !== revision) return;
      for (const member of group.members) {
        if (member.memberId !== fakeCurrentUserId) upsertApproval(zine, member.memberId);
      }
      completeIfApproved(zine, group);
    }, autoApproveMs);
  }

  return {
    ensureSession: () =>
      run(() => {
        requireSignedIn();
        return { memberId: fakeCurrentUserId };
      }),

    getAuthState: () => run(() => ({ ...authState })),

    // Same shapes as the real sign-in; any address works and the code is
    // always fakeEmailCode.
    requestEmailCode: (email) =>
      run(() => {
        const clean = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return fail('INVALID_INPUT');
        pendingEmail = clean;
      }),

    verifyEmailCode: (email, code) =>
      run(() => {
        const clean = email.trim().toLowerCase();
        if (clean !== pendingEmail || code.replace(/\s+/g, '') !== fakeEmailCode) {
          return fail('INVALID_INPUT');
        }
        pendingEmail = undefined;
        authState = { email: clean, guest: false, status: 'signed-in' };
      }),

    signInAsGuest: () =>
      run(() => {
        authState = { guest: true, status: 'signed-in' };
      }),

    signOut: () =>
      run(() => {
        pendingEmail = undefined;
        authState = { status: 'signed-out' };
      }),

    getClock: (groupId) =>
      run(() => {
        const group = requireGroup(groupId);
        return { slot: slotFor(group), today: todayFor(group) };
      }),

    listNotifications: () =>
      run(() =>
        state.notifications
          .slice()
          .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
          .slice(0, 50)
          .map((notification) => ({ ...notification })),
      ),

    markNotificationsRead: () =>
      run(() => {
        for (const notification of state.notifications) notification.read = true;
      }),

    listGroups: () =>
      run(() =>
        state.groups
          .slice()
          .sort((left, right) => left.createdAtMs - right.createdAtMs)
          .map(({ iconPath, id, name, timezone }) => ({
            id,
            name,
            timezone,
            ...(iconPath ? { iconPath } : {}),
          })),
      ),

    createGroup: ({ displayName, name, timezone }) =>
      run(() => {
        const cleanName = normalizeLabel(name, 40);
        const cleanDisplayName = normalizeLabel(displayName, 20);
        if (!cleanName || !cleanDisplayName || !isKnownTimezone(timezone)) {
          return fail('INVALID_INPUT');
        }
        if (state.groups.length >= maxGroupsPerUser) return fail('LIMIT_REACHED');
        // Someone who already has a profile keeps its name and icon.
        const profile = state.groups
          .flatMap((existing) => existing.members)
          .find((member) => member.memberId === fakeCurrentUserId);
        const group: FakeGroup = {
          createdAtMs: now(),
          id: randomUuid(),
          members: [profile ? { ...profile } : { displayName: cleanDisplayName, memberId: fakeCurrentUserId }],
          name: cleanName,
          timezone,
        };
        state.groups.push(group);
        return group.id;
      }),

    createInvite: (groupId) =>
      run(() => {
        requireGroup(groupId);
        const open = state.invites.filter(
          (invite) =>
            invite.groupId === groupId && !invite.claimed && invite.expiresAtMs > now(),
        );
        if (open.length >= maxOpenInvites) return fail('LIMIT_REACHED');
        const token = randomHex(64);
        state.invites.push({
          claimed: false,
          expiresAtMs: now() + inviteLifetimeMs,
          groupId,
          token,
        });
        return token;
      }),

    claimInvite: (token, displayName) =>
      run(() => {
        if (!normalizeLabel(displayName, 20)) return fail('INVALID_INPUT');
        // Unknown, expired and used invites are indistinguishable.
        const invite = state.invites.find((candidate) => candidate.token === token);
        if (invite) {
          if (invite.expiresAtMs <= now()) return fail('NOT_FOUND');
          return invite.groupId;
        }
        // Preview shortcut: any other well-formed token opens the seeded group;
        // the current user is already a Member, so nothing is added.
        if (!/^[0-9a-f]{64}$/.test(token) || /^0{64}$/.test(token)) return fail('NOT_FOUND');
        return fakeGroupId;
      }),

    getToday: (groupId) => run(() => todayFor(requireGroup(groupId))),

    // Like the row-level security on the real tables, lists of unknown or
    // foreign ids are empty instead of an error.
    listMembers: (groupId) =>
      run(() =>
        (state.groups.find((group) => group.id === groupId)?.members ?? []).map(
          (member) => ({ ...member }),
        ),
      ),

    listPosts: (groupId) =>
      run(() =>
        state.posts
          .filter((post) => post.groupId === groupId)
          .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))
          .map((post) => ({ ...post })),
      ),

    listZines: (groupId) =>
      run(() =>
        state.zines
          .filter((zine) => zine.groupId === groupId)
          .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))
          .map((zine) => ({ ...zine })),
      ),

    listZinePages: (zineId) =>
      run(() =>
        state.pages
          .filter((page) => page.zineId === zineId)
          .sort((left, right) => left.position - right.position)
          .map(
            (page): GroupZinePage => ({
              decoration: page.decoration,
              id: page.id,
              position: page.position,
              postId: page.postId,
              revision: page.revision,
              zineId: page.zineId,
              ...toLockFields(page),
            }),
          ),
      ),

    listApprovals: (zineId) =>
      run(() =>
        state.approvals
          .filter((row) => row.zineId === zineId)
          .sort((left, right) => left.approvedAtMs - right.approvedAtMs)
          .map(({ memberId, zineRevision }) => ({ memberId, zineRevision })),
      ),

    // Same rules as add_zine_pages.
    addZinePages: (zineId, postIds) =>
      run(() => {
        const { zine } = requireZine(zineId);
        if (zine.status !== 'editing' || postIds.length < 1 || new Set(postIds).size !== postIds.length) {
          return fail('INVALID_INPUT');
        }
        const pages = state.pages.filter((page) => page.zineId === zineId);
        if (pages.length + postIds.length > 8) return fail('LIMIT_REACHED');
        if (pages.some((page) => postIds.includes(page.postId))) return fail('INVALID_INPUT');
        if (!postIds.every((id) => state.posts.some((post) => post.id === id && post.groupId === zine.groupId))) {
          return fail('NOT_FOUND');
        }
        postIds.forEach((postId, index) => {
          state.pages.push({
            decoration: must(createPageDecorationSnapshot()),
            groupId: zine.groupId,
            id: randomUuid(),
            position: pages.length + index + 1,
            postId,
            revision: 1,
            zineId,
          });
        });
        zine.revision += 1;
        for (let index = state.approvals.length - 1; index >= 0; index -= 1) {
          if (state.approvals[index].zineId === zine.id) state.approvals.splice(index, 1);
        }
        return zine.revision;
      }),

    getProfile: () =>
      run(() => {
        const me = state.groups
          .flatMap((group) => group.members)
          .find((member) => member.memberId === fakeCurrentUserId);
        return me
          ? { displayName: me.displayName, ...(me.avatarPath ? { avatarPath: me.avatarPath } : {}) }
          : undefined;
      }),

    listReactions: (groupId) =>
      run(() =>
        state.reactions
          .filter((reaction) =>
            state.posts.some((post) => post.id === reaction.postId && post.groupId === groupId),
          )
          .map((reaction) => ({ ...reaction })),
      ),

    listDmThreads: () =>
      run(() => {
        const byOther = new Map<string, FakeDm[]>();
        for (const message of state.dms) {
          const other = otherOf(message);
          if (other === undefined || !sharesGroup(other)) continue;
          byOther.set(other, [...(byOther.get(other) ?? []), message]);
        }
        const threads: DmThread[] = [];
        for (const [otherId, messages] of byOther) {
          const sorted = [...messages].sort((left, right) => right.createdAtMs - left.createdAtMs);
          const last = sorted[0];
          const member = memberAnywhere(otherId);
          if (!last || !member) continue;
          const latestPost = sorted
            .map((message) => dmPostOf(message))
            .find((post) => post !== undefined && !post.removed);
          threads.push({
            lastAt: toIso(last.createdAtMs),
            lastBody: last.body,
            lastFromMe: last.senderId === fakeCurrentUserId,
            otherId,
            otherName: member.displayName,
            unread: sorted.some(
              (message) => message.recipientId === fakeCurrentUserId && message.readAtMs === undefined,
            ),
            ...(member.avatarPath ? { otherAvatarPath: member.avatarPath } : {}),
            ...(latestPost ? { post: latestPost } : {}),
          });
        }
        return threads.sort((left, right) => right.lastAt.localeCompare(left.lastAt));
      }),

    listDmMessages: (otherId) =>
      run(() => {
        if (!isUuid(otherId)) return fail('INVALID_INPUT');
        if (!sharesGroup(otherId)) return [];
        return state.dms
          .filter((message) => otherOf(message) === otherId)
          .sort((left, right) => left.createdAtMs - right.createdAtMs)
          .slice(-200)
          .map(toDmMessage);
      }),

    sendDm: (recipientId, body, postId, messageId = randomUuid()) =>
      run(() => {
        const clean = body.trim();
        if (
          !isUuid(recipientId) ||
          recipientId === fakeCurrentUserId ||
          Array.from(clean).length === 0 ||
          clean.length > 500
        ) {
          return fail('INVALID_INPUT');
        }
        const existing = state.dms.find((message) => message.id === messageId);
        if (existing) {
          return existing.senderId === fakeCurrentUserId ? toDmMessage(existing) : fail('NOT_FOUND');
        }
        if (!sharesGroup(recipientId)) return fail('NOT_FOUND');
        let postGroupId: string | undefined;
        if (postId !== undefined) {
          const post = state.posts.find((candidate) => candidate.id === postId);
          const group = post ? state.groups.find((candidate) => candidate.id === post.groupId) : undefined;
          if (
            !post ||
            state.removedPostIds.has(postId) ||
            ![fakeCurrentUserId, recipientId].includes(post.authorId) ||
            !group?.members.some((member) => member.memberId === recipientId) ||
            !group.members.some((member) => member.memberId === fakeCurrentUserId)
          ) {
            return fail('NOT_FOUND');
          }
          postGroupId = post.groupId;
        } else if (!state.dms.some((message) => otherOf(message) === recipientId)) {
          // A conversation begins as a reply to a post.
          return fail('INVALID_INPUT');
        }
        const message: FakeDm = {
          body: clean,
          createdAtMs: now(),
          id: messageId,
          recipientId,
          senderId: fakeCurrentUserId,
          ...(postId !== undefined ? { postGroupId, postId } : {}),
        };
        state.dms.push(message);
        return toDmMessage(message);
      }),

    markDmRead: (otherId) =>
      run(() => {
        for (const message of state.dms) {
          if (
            message.senderId === otherId &&
            message.recipientId === fakeCurrentUserId &&
            message.readAtMs === undefined
          ) {
            message.readAtMs = now();
          }
        }
      }),

    listPhotoFingerprints: (groupId) =>
      run(() => {
        requireGroup(groupId);
        const found: Record<string, string> = {};
        const prefix = `${groupId}/`;
        for (const [path, uri] of state.photos) {
          if (path.startsWith(prefix)) found[path] = `${textHash(uri)}:${uri.length}`;
        }
        // Seeded photos not drawn yet: one seed is one picture.
        for (const [path, seed] of state.photoSeeds) {
          if (path.startsWith(prefix) && !(path in found)) found[path] = `seed:${seed}`;
        }
        return found;
      }),

    listPostLayers: (groupId) =>
      run(() =>
        state.layers
          .filter((layer) =>
            state.posts.some((post) => post.id === layer.postId && post.groupId === groupId),
          )
          .map((layer) => ({ ...layer })),
      ),

    // Same rules as save_post_layer: one layer per Member per post, only one's own.
    savePostLayer: (postId, expectedRevision, decoration) =>
      run(() => {
        const post = state.posts.find((candidate) => candidate.id === postId);
        if (!post) return fail('NOT_FOUND');
        requireGroup(post.groupId);
        if (
          !Number.isSafeInteger(expectedRevision) ||
          expectedRevision < 0 ||
          !validatePageDecorationSnapshot(decoration) ||
          decoration.design !== undefined ||
          JSON.stringify(decoration).length > maxLayerChars
        ) {
          return fail('INVALID_INPUT');
        }
        if (
          decoration.bundledStickerPlacements.length > 60 ||
          decoration.doodleLayer.strokes.length > 600
        ) {
          return fail('LIMIT_REACHED');
        }
        const layer = state.layers.find(
          (candidate) => candidate.postId === postId && candidate.memberId === fakeCurrentUserId,
        );
        const current = layer?.revision ?? 0;
        if (current !== expectedRevision) {
          if (layer && JSON.stringify(layer.decoration) === JSON.stringify(decoration)) {
            return { decoration: layer.decoration, revision: current, saved: true };
          }
          return { ...(layer ? { decoration: layer.decoration } : {}), revision: current, saved: false };
        }
        const stored = must(createPageDecorationSnapshot(decoration));
        if (layer) {
          layer.decoration = stored;
          layer.revision += 1;
        } else {
          state.layers.push({
            createdAt: toIso(now()),
            decoration: stored,
            memberId: fakeCurrentUserId,
            postId,
            revision: 1,
          });
        }
        return { decoration: stored, revision: current + 1, saved: true };
      }),

    setGroupIcon: (groupId, jpegDataUri, iconId = randomUuid()) =>
      run(() => {
        if (!dataUriToJpegBytes(jpegDataUri) || !isUuid(groupId) || !isUuid(iconId)) {
          return fail('INVALID_INPUT');
        }
        const group = requireGroup(groupId);
        const objectPath = `${groupId}/${iconId}`;
        if (state.posts.some((post) => post.objectPath === objectPath)) return fail('INVALID_INPUT');
        if (!state.photos.has(objectPath)) state.photos.set(objectPath, jpegDataUri);
        group.iconPath = objectPath;
        return objectPath;
      }),

    // One name and one icon, the same in every Group.
    setProfileName: (displayName) =>
      run(() => {
        const clean = normalizeLabel(displayName, 20);
        if (!clean) return fail('INVALID_INPUT');
        for (const group of state.groups) {
          for (const member of group.members) {
            if (member.memberId === fakeCurrentUserId) member.displayName = clean;
          }
        }
        return clean;
      }),

    setProfileAvatar: (jpegDataUri, avatarId = randomUuid()) =>
      run(() => {
        if (!dataUriToJpegBytes(jpegDataUri) || !isUuid(avatarId)) return fail('INVALID_INPUT');
        const mine = state.groups
          .flatMap((group) => group.members)
          .filter((member) => member.memberId === fakeCurrentUserId);
        if (mine.length === 0) return fail('NOT_FOUND');
        const objectPath = `${fakeCurrentUserId}/${avatarId}`;
        if (!state.photos.has(objectPath)) state.photos.set(objectPath, jpegDataUri);
        for (const member of mine) member.avatarPath = objectPath;
        return objectPath;
      }),

    setReaction: (postId, emoji) =>
      run(() => {
        if (!state.posts.some((post) => post.id === postId)) return fail('NOT_FOUND');
        if (emoji !== undefined && !isReactionEmoji(emoji)) return fail('INVALID_INPUT');
        const index = state.reactions.findIndex(
          (reaction) => reaction.postId === postId && reaction.memberId === fakeCurrentUserId,
        );
        if (index >= 0) state.reactions.splice(index, 1);
        if (emoji !== undefined) {
          state.reactions.push({ emoji, memberId: fakeCurrentUserId, postId });
        }
      }),

    // The preview only remembers that this browser subscribed.
    savePushSubscription: (subscription) =>
      run(() => {
        if (!isPushSubscriptionKeys(subscription)) return fail('INVALID_INPUT');
        pushEndpoints.add(subscription.endpoint);
      }),

    removePushSubscription: (endpoint) =>
      run(() => {
        pushEndpoints.delete(endpoint);
      }),

    // Same rules as remove_post: the author only, never a post a ZINE uses;
    // the photo itself is kept.
    removePost: (postId) =>
      run(() => {
        const index = state.posts.findIndex((post) => post.id === postId);
        const post = state.posts[index];
        if (!post) {
          if (state.removedPostIds.has(postId)) return;
          return fail('NOT_FOUND');
        }
        if (post.authorId !== fakeCurrentUserId) return fail('NOT_FOUND');
        if (state.pages.some((page) => page.postId === postId)) return fail('INVALID_INPUT');
        state.posts.splice(index, 1);
        state.removedPostIds.add(postId);
      }),

    // Same rules as rename_zine: editing ZINEs only; a new title raises the
    // revision and withdraws approvals.
    renameZine: (zineId, title) =>
      run(() => {
        const { zine } = requireZine(zineId);
        const cleanTitle = normalizeLabel(title, 30);
        if (!cleanTitle || zine.status !== 'editing') return fail('INVALID_INPUT');
        if (zine.title === cleanTitle) return zine.revision;
        zine.title = cleanTitle;
        zine.revision += 1;
        for (let index = state.approvals.length - 1; index >= 0; index -= 1) {
          if (state.approvals[index].zineId === zine.id) state.approvals.splice(index, 1);
        }
        return zine.revision;
      }),

    // Same rules as set_member_avatar: own row only, the object is in this
    // Group's folder, and a post's photo is not reused as an icon.
    setAvatar: (groupId, jpegDataUri, avatarId = randomUuid()) =>
      run(() => {
        if (!dataUriToJpegBytes(jpegDataUri) || !isUuid(groupId) || !isUuid(avatarId)) {
          return fail('INVALID_INPUT');
        }
        const group = requireGroup(groupId);
        const me = group.members.find((member) => member.memberId === fakeCurrentUserId);
        if (!me) return fail('NOT_FOUND');
        const objectPath = `${groupId}/${avatarId}`;
        if (state.posts.some((post) => post.objectPath === objectPath)) {
          return fail('INVALID_INPUT');
        }
        if (!state.photos.has(objectPath)) state.photos.set(objectPath, jpegDataUri);
        me.avatarPath = objectPath;
        return objectPath;
      }),

    uploadPost: (groupId, jpegDataUri, postId = randomUuid(), caption) =>
      run(() => {
        if (!dataUriToJpegBytes(jpegDataUri) || !isUuid(groupId) || !isUuid(postId)) {
          return fail('INVALID_INPUT');
        }
        // Blank means no caption; too long is refused rather than cut.
        const cleanCaption =
          caption !== undefined && caption.trim() !== '' ? normalizeLabel(caption, 80) : undefined;
        if (caption !== undefined && caption.trim() !== '' && !cleanCaption) {
          return fail('INVALID_INPUT');
        }
        const group = requireGroup(groupId);
        const objectPath = `${groupId}/${postId}`;
        // Storage upload without upsert: a retry keeps the first object.
        if (!state.photos.has(objectPath)) state.photos.set(objectPath, jpegDataUri);

        const existing = state.posts.find((post) => post.id === postId);
        if (existing) {
          return existing.authorId === fakeCurrentUserId && existing.groupId === groupId
            ? { ...existing }
            : fail('NOT_FOUND');
        }
        const today = todayFor(group);
        const mineToday = state.posts.filter(
          (post) =>
            post.groupId === groupId &&
            post.authorId === fakeCurrentUserId &&
            post.localDate === today,
        );
        if (mineToday.length >= maxPostsPerDay) return fail('LIMIT_REACHED');
        // One Theme post per slot; anything more in the same slot is Other.
        const slot = slotFor(group);
        const isTheme = !mineToday.some(
          (candidate) => candidate.kind === 'theme' && candidate.themeSlot === slot,
        );
        const post: GroupPost = {
          authorId: fakeCurrentUserId,
          createdAt: toIso(now()),
          groupId,
          id: postId,
          kind: isTheme ? 'theme' : 'other',
          localDate: today,
          objectPath,
          ...(isTheme ? { themeSlot: slot } : {}),
          ...(cleanCaption ? { caption: cleanCaption } : {}),
        };
        state.posts.push(post);
        return { ...post };
      }),

    getPhotoUrls: (objectPaths) =>
      run(() => {
        const urls: Record<string, string> = {};
        for (const path of new Set(objectPaths)) {
          let uri = state.photos.get(path);
          const seed = state.photoSeeds.get(path);
          if (uri === undefined && seed !== undefined) {
            // Drawn on first use, not at module load: it needs a canvas.
            uri = createPhoto(seed) ?? fallbackPhoto;
            state.photos.set(path, uri);
          }
          if (uri !== undefined) urls[path] = uri;
        }
        return urls;
      }),

    createZine: (groupId, title, postIds, zineId) =>
      run(() => {
        const group = requireGroup(groupId);
        // The same id sent again (a retry after a lost answer) is the same ZINE.
        const existing = zineId ? state.zines.find((zine) => zine.id === zineId) : undefined;
        if (existing) {
          return existing.groupId === group.id && existing.createdBy === fakeCurrentUserId
            ? existing.id
            : fail('NOT_FOUND');
        }
        const cleanTitle = normalizeLabel(title, 30);
        if (!cleanTitle || postIds.length < 1 || postIds.length > 8 || new Set(postIds).size !== postIds.length) {
          return fail('INVALID_INPUT');
        }
        // Every page must be a post of this same Group.
        if (!postIds.every((id) => state.posts.some((post) => post.id === id && post.groupId === groupId))) {
          return fail('NOT_FOUND');
        }
        const zine: GroupZine = {
          createdAt: toIso(now()),
          createdBy: fakeCurrentUserId,
          groupId: group.id,
          id: zineId ?? randomUuid(),
          revision: 1,
          status: 'editing',
          title: cleanTitle,
        };
        state.zines.push(zine);
        postIds.forEach((postId, index) => {
          state.pages.push({
            decoration: must(createPageDecorationSnapshot()),
            groupId: group.id,
            id: randomUuid(),
            position: index + 1,
            postId,
            revision: 1,
            zineId: zine.id,
          });
        });
        return zine.id;
      }),

    // 60 second lease; asking again as the holder renews it.
    acquirePageLock: (pageId) =>
      run(() => {
        const { page, zine } = requirePage(pageId);
        const free = page.lockHolder === undefined || page.lockHolder === fakeCurrentUserId || !lockIsLive(page);
        const acquired = zine.status === 'editing' && free;
        if (acquired) {
          page.lockHolder = fakeCurrentUserId;
          page.lockExpiresAtMs = now() + lockLeaseMs;
        }
        return {
          acquired,
          decoration: page.decoration,
          revision: page.revision,
          zineStatus: zine.status,
          ...toLockFields(page),
        };
      }),

    releasePageLock: (pageId) =>
      run(() => {
        const page = state.pages.find((candidate) => candidate.id === pageId);
        if (page?.lockHolder === fakeCurrentUserId) {
          delete page.lockHolder;
          delete page.lockExpiresAtMs;
        }
      }),

    // A save bumps the page and ZINE revisions, which drops every approval.
    savePage: (pageId, expectedRevision, decoration) =>
      run(() => {
        const { page, zine } = requirePage(pageId);
        if (
          !validatePageDecorationSnapshot(decoration) ||
          JSON.stringify(decoration).length > maxDecorationChars
        ) {
          return fail('INVALID_INPUT');
        }
        const reason =
          zine.status !== 'editing'
            ? 'completed'
            : page.lockHolder !== undefined && page.lockHolder !== fakeCurrentUserId
              ? 'lock-lost'
              : page.revision !== expectedRevision
                ? 'stale-revision'
                : undefined;
        if (reason) return { reason, revision: page.revision, saved: false };

        page.decoration = must(createPageDecorationSnapshot(decoration));
        page.revision += 1;
        page.lockHolder = fakeCurrentUserId;
        page.lockExpiresAtMs = now() + lockLeaseMs;
        zine.revision += 1;
        for (let index = state.approvals.length - 1; index >= 0; index -= 1) {
          if (state.approvals[index].zineId === zine.id) state.approvals.splice(index, 1);
        }
        return { revision: page.revision, saved: true };
      }),

    approveZine: (zineId, zineRevision) =>
      run(() => {
        const { group, zine } = requireZine(zineId);
        const reason =
          zine.status === 'completed'
            ? 'completed'
            : zine.revision !== zineRevision
              ? 'stale-revision'
              : undefined;
        if (!reason) {
          upsertApproval(zine, fakeCurrentUserId);
          completeIfApproved(zine, group);
          if (zine.status === 'editing') scheduleOtherApprovals(zine.id, zine.revision);
        }
        return {
          status: zine.status,
          ...countApprovals(zine, group),
          ...(reason ? { reason } : {}),
        };
      }),
  };
}

function createSeed(nowMs: number): FakeState {
  const timezone = 'Asia/Tokyo';
  const today = localDateIn(timezone, nowMs);
  const yui = fixedUuid(2);
  const sota = fixedUuid(3);
  const mio = fixedUuid(4);
  const members: GroupMember[] = [
    { displayName: 'あなた', memberId: fakeCurrentUserId },
    // Two Members have an icon photo, so icons can be looked at in the preview.
    { avatarPath: `${fakeGroupId}/avatar-yui`, displayName: 'ゆい', memberId: yui },
    { displayName: 'そうた', memberId: sota },
    { avatarPath: `${fakeGroupId}/avatar-mio`, displayName: 'みお', memberId: mio },
  ];
  const state: FakeState = {
    approvals: [],
    dms: [],
    groups: [
      {
        createdAtMs: nowMs - 30 * dayMs,
        id: fakeGroupId,
        members,
        name: '放課後クラブ',
        timezone,
      },
    ],
    invites: [],
    layers: [],
    pages: [],
    photoSeeds: new Map(),
    reactions: [],
    removedPostIds: new Set(),
    notifications: [],
    photos: new Map(),
    posts: [],
    zines: [],
  };

  state.photoSeeds.set(`${fakeGroupId}/avatar-yui`, 41);
  state.photoSeeds.set(`${fakeGroupId}/avatar-mio`, 57);

  let postCount = 0;
  const addPost = (
    authorId: string,
    kind: GroupPost['kind'],
    daysAgo: number,
    ageMs: number,
  ) => {
    postCount += 1;
    const id = fixedUuid(0x100 + postCount);
    const objectPath = `${fakeGroupId}/${id}`;
    state.photoSeeds.set(objectPath, postCount);
    const post: GroupPost = {
      authorId,
      createdAt: toIso(nowMs - daysAgo * dayMs - ageMs),
      groupId: fakeGroupId,
      id,
      kind,
      localDate: shiftDate(today, -daysAgo),
      objectPath,
    };
    state.posts.push(post);
    return post;
  };

  // Today: two other Members have answered the current Theme, the current
  // user has not.
  const currentSlot = slotAt(timezone, nowMs);
  const todayYui = addPost(yui, 'theme', 0, 40 * 60_000);
  todayYui.themeSlot = currentSlot;
  todayYui.caption = 'かえりみちで見つけた';
  const todaySota = addPost(sota, 'theme', 0, 15 * 60_000);
  todaySota.themeSlot = currentSlot;
  // Two Members already drew on そうた's photo, so layers show in the preview.
  state.layers.push(
    {
      createdAt: toIso(nowMs - 10 * 60_000),
      decoration: seedLayer('seed-layer-yui', [
        { ink: 'white', stickerId: 'bundled-hand-ring-v1', x: 0.55, y: 0.62 },
      ], [
        { x: 0.18, y: 0.2 },
        { x: 0.3, y: 0.16 },
        { x: 0.42, y: 0.22 },
      ]),
      memberId: yui,
      postId: todaySota.id,
      revision: 1,
    },
    {
      createdAt: toIso(nowMs - 5 * 60_000),
      decoration: seedLayer('seed-layer-mio', [
        { ink: 'white', stickerId: 'bundled-hand-text-v1', text: 'いいね！', x: 0.3, y: 0.85 },
        { stickerId: 'bundled-tape-v1', x: 0.82, y: 0.08 },
      ]),
      memberId: mio,
      postId: todaySota.id,
      revision: 1,
    },
  );
  const yesterdayYui = addPost(yui, 'theme', 1, 5 * 3_600_000);
  const yesterdaySota = addPost(sota, 'theme', 1, 4 * 3_600_000);
  const yesterdayMio = addPost(mio, 'theme', 1, 3 * 3_600_000);
  addPost(fakeCurrentUserId, 'theme', 1, 2 * 3_600_000);
  addPost(yui, 'other', 1, 3_600_000);
  const earlierMe = addPost(fakeCurrentUserId, 'theme', 2, 6 * 3_600_000);
  const earlierYui = addPost(yui, 'theme', 2, 5 * 3_600_000);
  addPost(sota, 'theme', 2, 4 * 3_600_000);
  addPost(mio, 'theme', 2, 3 * 3_600_000);
  addPost(fakeCurrentUserId, 'other', 2, 2 * 3_600_000);

  // Older Theme posts are spread over the three slots of their day.
  let spread = 0;
  for (const post of state.posts) {
    if (post.kind === 'theme' && post.themeSlot === undefined) {
      post.themeSlot = ((spread % 3) + 1) as 1 | 2 | 3;
      spread += 1;
    }
  }
  yesterdayMio.caption = 'きのうのおひる';

  const notify = (
    kind: GroupNotification['kind'],
    ageMs: number,
    extra: Partial<GroupNotification>,
  ) => {
    state.notifications.push({
      createdAt: toIso(nowMs - ageMs),
      groupId: fakeGroupId,
      groupName: '放課後クラブ',
      id: fixedUuid(0x500 + state.notifications.length + 1),
      kind,
      read: false,
      ...extra,
    });
  };
  // ゆい replied to one of the current user's photos; not opened yet.
  state.dms.push(
    {
      body: 'この写真すき！どこで撮ったの？',
      createdAtMs: nowMs - 2 * 3_600_000,
      id: fixedUuid(0x700 + 1),
      postGroupId: fakeGroupId,
      postId: earlierMe.id,
      recipientId: fakeCurrentUserId,
      senderId: yui,
    },
  );
  // Friends have already reacted to one of the current user's older posts.
  state.reactions.push(
    { emoji: reactionEmojis[0], memberId: yui, postId: earlierMe.id },
    { emoji: reactionEmojis[4], memberId: mio, postId: earlierMe.id },
    { emoji: reactionEmojis[3], memberId: sota, postId: todayYui.id },
  );
  notify('post', 15 * 60_000, { actorName: 'そうた', postId: todaySota.id });
  notify('post', 40 * 60_000, { actorName: 'ゆい', postId: todayYui.id });
  notify('theme', 50 * 60_000, { themeDate: today, themeSlot: currentSlot });

  const emptyDecoration = must(createPageDecorationSnapshot());
  const addPage = (
    zineId: string,
    position: number,
    postId: string,
    revision: number,
    decoration: PageDecorationSnapshot,
    lock?: { expiresAtMs: number; holder: string },
  ) => {
    state.pages.push({
      decoration,
      groupId: fakeGroupId,
      id: fixedUuid(0x300 + state.pages.length + 1),
      position,
      postId,
      revision,
      zineId,
      ...(lock ? { lockExpiresAtMs: lock.expiresAtMs, lockHolder: lock.holder } : {}),
    });
  };

  // In progress: page 2 is being edited by そうた (lease ends 40s after start);
  // ゆい has approved the current revision.
  const editingId = fixedUuid(0x200);
  state.zines.push({
    createdAt: toIso(nowMs - 3 * 3_600_000),
    createdBy: mio,
    groupId: fakeGroupId,
    id: editingId,
    revision: 1,
    status: 'editing',
    title: '放課後の寄り道',
  });
  addPage(editingId, 1, yesterdayYui.id, 1, emptyDecoration);
  addPage(editingId, 2, yesterdaySota.id, 1, emptyDecoration, {
    expiresAtMs: nowMs + 40_000,
    holder: sota,
  });
  addPage(editingId, 3, yesterdayMio.id, 1, emptyDecoration);
  state.approvals.push({
    approvedAtMs: nowMs - 10 * 60_000,
    memberId: yui,
    zineId: editingId,
    zineRevision: 1,
  });

  // Completed: every Member approved revision 4 (1 + one save on page 1 + two on page 2).
  const completedId = fixedUuid(0x201);
  state.zines.push({
    completedAt: toIso(nowMs - 20 * 3_600_000),
    createdAt: toIso(nowMs - dayMs - 6 * 3_600_000),
    createdBy: yui,
    groupId: fakeGroupId,
    id: completedId,
    revision: 4,
    status: 'completed',
    title: 'テスト週間',
  });
  addPage(
    completedId,
    1,
    earlierMe.id,
    2,
    seedDecoration('seed-page-1', [
      ['bundled-provisional-heart-v1', 0.2, 0.2, 345, 1.2],
      ['bundled-provisional-star-v1', 0.8, 0.15, 15, 1],
    ]),
  );
  addPage(
    completedId,
    2,
    earlierYui.id,
    3,
    seedDecoration(
      'seed-page-2',
      [['bundled-provisional-sparkle-v1', 0.75, 0.8, 0, 1.4]],
      [
        { x: 0.2, y: 0.7 },
        { x: 0.3, y: 0.76 },
        { x: 0.42, y: 0.72 },
        { x: 0.52, y: 0.78 },
      ],
    ),
  );
  members.forEach((member, index) => {
    state.approvals.push({
      approvedAtMs: nowMs - 21 * 3_600_000 + index * 60_000,
      memberId: member.memberId,
      zineId: completedId,
      zineRevision: 4,
    });
  });
  return state;
}

function seedDecoration(
  scope: string,
  stickers: readonly (readonly [string, number, number, number, number])[],
  stroke?: readonly { x: number; y: number }[],
): PageDecorationSnapshot {
  const bundledStickerPlacements: BundledStickerPlacement[] = stickers.map(
    ([stickerId, x, y, rotationDegrees, scale], index) => ({
      placementId: must(createLocalBundledStickerPlacementId(scope, index)),
      rotationDegrees,
      scale,
      stickerId,
      x,
      y,
      zOrder: index,
    }),
  );
  const doodleLayer = stroke
    ? must(
        createPageDoodleLayer([
          {
            createdOrder: 0,
            points: stroke.map((point, order) => ({ order, ...point })),
            strokeId: `local-doodle-stroke-${scope}`,
          },
        ]),
      )
    : undefined;
  return must(
    createPageDecorationSnapshot({
      bundledStickerPlacements,
      ...(doodleLayer ? { doodleLayer } : {}),
    }),
  );
}

function seedLayer(
  scope: string,
  stickers: readonly { ink?: 'white'; stickerId: string; text?: string; x: number; y: number }[],
  stroke?: readonly { x: number; y: number }[],
): PageDecorationSnapshot {
  const bundledStickerPlacements: BundledStickerPlacement[] = stickers.map(
    ({ ink, stickerId, text, x, y }, index) => ({
      ...(ink ? { ink } : {}),
      placementId: must(createLocalBundledStickerPlacementId(scope, index)),
      rotationDegrees: index % 2 === 0 ? 352 : 8,
      scale: 1,
      stickerId,
      ...(text ? { text } : {}),
      x,
      y,
      zOrder: index,
    }),
  );
  const doodleLayer = stroke
    ? must(
        createPageDoodleLayer([
          {
            createdOrder: 0,
            ink: 'white',
            points: stroke.map((point, order) => ({ order, ...point })),
            strokeId: `local-doodle-stroke-${scope}`,
          },
        ]),
      )
    : undefined;
  return must(
    createPageDecorationSnapshot({ bundledStickerPlacements, ...(doodleLayer ? { doodleLayer } : {}) }),
  );
}

// A seed that fails validation is a bug in this file, not a runtime case.
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Invalid fake group seed.');
  return value;
}

function fixedUuid(value: number) {
  return `00000000-0000-4000-8000-${value.toString(16).padStart(12, '0')}`;
}

function randomHex(length: number) {
  let hex = '';
  while (hex.length < length) hex += Math.floor(Math.random() * 16).toString(16);
  return hex;
}

function randomUuid() {
  const hex = randomHex(32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
}

function toIso(ms: number) {
  return new Date(ms).toISOString();
}

// Same rule as private.normalize_label.
function normalizeLabel(value: string, maxLength: number) {
  const cleaned = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return cleaned === '' || Array.from(cleaned).length > maxLength ? undefined : cleaned;
}

function isKnownTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

// The Group local date, like group_today(): the Group's fixed timezone applied
// to the clock.
// Same boundaries as private.theme_slot_at: before 11:00, before 17:00, later.
function slotAt(timezone: string, ms: number): 1 | 2 | 3 {
  let hour = 0;
  try {
    hour = Number(
      new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: timezone })
        .formatToParts(new Date(ms))
        .find((part) => part.type === 'hour')?.value,
    );
  } catch {
    hour = 0;
  }
  return hour < 11 ? 1 : hour < 17 ? 2 : 3;
}

function localDateIn(timezone: string, ms: number) {
  const formatted = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: timezone,
    year: 'numeric',
  }).format(new Date(ms));
  return /^\d{4}-\d{2}-\d{2}$/.test(formatted) ? formatted : toIso(ms).slice(0, 10);
}

function shiftDate(date: string, days: number) {
  return toIso(Date.parse(`${date}T00:00:00Z`) + days * dayMs).slice(0, 10);
}
