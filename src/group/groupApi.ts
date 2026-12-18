import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { PageDecorationSnapshot } from '../stickers/stickerSchema.ts';
import type { PostReaction, ReactionEmoji } from './groupReactions.ts';
import {
  dataUriToJpegBytes,
  dataUriToPostImage,
  isUuid,
  mapApproveZineResult,
  mapChatMessage,
  mapGroupChat,
  mapGroupApproval,
  mapGroupClock,
  mapGroupMember,
  mapGroupNotification,
  mapGroupPost,
  mapGroupProfile,
  mapPostLayer,
  mapPostReaction,
  mapGroupSummary,
  mapGroupZine,
  mapGroupZinePage,
  mapPageLockResult,
  mapRows,
  mapSavePageResult,
  mapSavePostLayerResult,
  toGroupApiErrorCode,
  type ApproveZineResult,
  type ChatMessage,
  type GroupChat,
  type GroupApiErrorCode,
  type GroupApproval,
  type GroupAuthState,
  type GroupClock,
  type GroupNotification,
  type GroupProfile,
  type GroupMember,
  type GroupPost,
  type GroupSummary,
  type GroupZine,
  type GroupZinePage,
  type PageLockResult,
  type PostLayer,
  type SavePageResult,
  type SavePostLayerResult,
} from './groupApiMapping.ts';

const photoBucket = 'group-photos';
const signedUrlSeconds = 3600;
const storageListPageSize = 1000;
const signedUrlRefreshMarginMs = 5 * 60_000;

// Callers only ever see a code, never raw server text.
// crypto.randomUUID only exists on secure origins; a phone opening the demo
// over plain http on the local network still needs an id.
function newUuid(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof cryptoApi?.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export class GroupApiError extends Error {
  readonly code: GroupApiErrorCode;

  constructor(code: GroupApiErrorCode) {
    super(code);
    this.name = 'GroupApiError';
    this.code = code;
  }
}

export type GroupApi = {
  acquirePageLock(pageId: string): Promise<PageLockResult>;
  approveZine(zineId: string, zineRevision: number): Promise<ApproveZineResult>;
  claimInvite(token: string, displayName: string): Promise<string>;
  createGroup(input: {
    name: string;
    displayName: string;
    timezone: string;
  }): Promise<string>;
  createInvite(groupId: string): Promise<string>;
  // Passing the same zineId again is safe: the server returns the ZINE it
  // already made instead of a duplicate, so a retry after a lost reply works.
  createZine(
    groupId: string,
    title: string,
    postIds: readonly string[],
    zineId?: string,
  ): Promise<string>;
  // Fails with SIGNED_OUT when nobody is signed in on this browser.
  ensureSession(): Promise<{ memberId: string }>;
  getAuthState(): Promise<GroupAuthState>;
  // The Group's local date and which of the day's three Themes is current.
  getClock(groupId: string): Promise<GroupClock>;
  getPhotoUrls(objectPaths: readonly string[]): Promise<Record<string, string>>;
  getToday(groupId: string): Promise<string>;
  // The caller's latest notifications across their Groups, newest first.
  listNotifications(): Promise<GroupNotification[]>;
  markNotificationsRead(): Promise<void>;
  // Sends a six-digit code to the address. A guest keeps their Groups: the
  // address is added to the account they already use. Anyone else signs in
  // (or signs up) with it.
  requestEmailCode(email: string): Promise<void>;
  // Completes requestEmailCode for the same address.
  verifyEmailCode(email: string, code: string): Promise<void>;
  // Starts using the app without an email, in this browser only.
  signInAsGuest(): Promise<void>;
  signOut(): Promise<void>;
  listApprovals(zineId: string): Promise<GroupApproval[]>;
  listGroups(): Promise<GroupSummary[]>;
  listMembers(groupId: string): Promise<GroupMember[]>;
  listPosts(groupId: string): Promise<GroupPost[]>;
  listZinePages(zineId: string): Promise<GroupZinePage[]>;
  listZines(groupId: string): Promise<GroupZine[]>;
  releasePageLock(pageId: string): Promise<void>;
  // Adds photos, in the given order, to a ZINE that is still being edited
  // (eight Pages at most). Resolves to the new ZINE revision.
  addZinePages(zineId: string, postIds: readonly string[]): Promise<number>;
  // The caller's own name and icon; undefined before they joined any Group.
  getProfile(): Promise<GroupProfile | undefined>;
  // Every reaction on posts of the Group.
  listReactions(groupId: string): Promise<PostReaction[]>;
  // The chat of every Group the caller is in, the latest first.
  listGroupChats(): Promise<GroupChat[]>;
  // The last messages of one Group's chat, oldest first.
  listGroupMessages(groupId: string): Promise<ChatMessage[]>;
  // Writes in a Group's chat, about one of its photos when postId is given.
  // The same messageId sent again is the same message.
  sendGroupMessage(
    groupId: string,
    body: string,
    postId?: string,
    messageId?: string,
  ): Promise<ChatMessage>;
  // The caller has seen a Group's chat up to now.
  markGroupChatRead(groupId: string): Promise<void>;
  // A fingerprint of each photo stored for the Group, by Storage path. The
  // same bytes give the same fingerprint, so a photo posted to several Groups
  // can be shown once. Paths without one are left out.
  listPhotoFingerprints(groupId: string): Promise<Record<string, string>>;
  // Every Member's layer of doodles and Stickers on posts of the Group,
  // oldest first (the order they are stacked in).
  listPostLayers(groupId: string): Promise<PostLayer[]>;
  // Saves the caller's own layer on a post. expectedRevision is the one last
  // seen, 0 when the caller has no layer there yet.
  savePostLayer(
    postId: string,
    expectedRevision: number,
    decoration: PageDecorationSnapshot,
  ): Promise<SavePostLayerResult>;
  // Uploads a square JPEG and makes it the Group's icon. Any Member may.
  setGroupIcon(groupId: string, jpegDataUri: string, iconId?: string): Promise<string>;
  // The caller's name in every Group. Resolves to the name as stored.
  setProfileName(displayName: string): Promise<string>;
  // Uploads a square JPEG and makes it the caller's icon in every Group.
  setProfileAvatar(jpegDataUri: string, avatarId?: string): Promise<string>;
  // One reaction per Member per post; undefined takes it away.
  setReaction(postId: string, emoji: ReactionEmoji | undefined): Promise<void>;
  // Stores this browser's push subscription for the caller, so the Server can
  // send them notifications while the app is closed. Saving the same endpoint
  // again is safe.
  savePushSubscription(subscription: PushSubscriptionKeys): Promise<void>;
  // Forgets one push subscription of the caller.
  removePushSubscription(endpoint: string): Promise<void>;
  // Takes back the caller's own post: hidden from every Member at once. A post
  // that a ZINE uses is refused with INVALID_INPUT.
  removePost(postId: string): Promise<void>;
  // Renames a ZINE that is still being edited; resolves to its new revision.
  renameZine(zineId: string, title: string): Promise<number>;
  // Uploads a square JPEG and shows it as the caller's icon in this Group.
  // Resolves to the Storage path of the new icon.
  setAvatar(groupId: string, jpegDataUri: string, avatarId?: string): Promise<string>;
  savePage(
    pageId: string,
    expectedRevision: number,
    decoration: PageDecorationSnapshot,
  ): Promise<SavePageResult>;
  uploadPost(
    groupId: string,
    jpegDataUri: string,
    postId?: string,
    caption?: string,
  ): Promise<GroupPost>;
};

type ServerResult = { data: unknown; error: unknown };

export function isGroupApiConfigured() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  return (
    typeof url === 'string' &&
    url.startsWith('https://') &&
    typeof key === 'string' &&
    key.length > 0
  );
}

let api: GroupApi | undefined;

const requestTimeoutMs = 45_000;

// A request that never answers (a phone moving between networks) would leave
// a screen waiting forever. After the limit it fails like any network error,
// which every screen already offers to retry.
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const upstream = init?.signal ?? undefined;
  const forwardAbort = () => controller.abort();
  if (upstream?.aborted) controller.abort();
  upstream?.addEventListener('abort', forwardAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
  // Giving a Page lock back must survive the tab being closed.
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const keepalive = url.endsWith('/rpc/release_page_lock') ? true : init?.keepalive;
  return fetch(input, { ...init, keepalive, signal: controller.signal })
    .catch((error: unknown) => {
      if (controller.signal.aborted && !upstream?.aborted) {
        throw new TypeError('request timed out');
      }
      throw error;
    })
    .finally(() => {
      clearTimeout(timer);
      upstream?.removeEventListener('abort', forwardAbort);
    });
}

export function getGroupApi(): GroupApi {
  if (api) return api;
  // Expo only inlines literal `process.env.EXPO_PUBLIC_*` accesses.
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!isGroupApiConfigured() || !url || !key) {
    throw new GroupApiError('NOT_CONFIGURED');
  }
  api = createApi(
    createClient(url, key, {
      auth: { autoRefreshToken: true, detectSessionInUrl: false, persistSession: true },
      global: { fetch: fetchWithTimeout },
    }),
  );
  return api;
}

// What a browser hands out for one push subscription. The two keys let the
// Server encrypt a message that only this browser can read.
export type PushSubscriptionKeys = { auth: string; endpoint: string; p256dh: string };

export function isPushSubscriptionKeys(value: PushSubscriptionKeys) {
  return (
    typeof value.endpoint === 'string' &&
    value.endpoint.startsWith('https://') &&
    value.endpoint.length <= 1000 &&
    typeof value.p256dh === 'string' &&
    /^[A-Za-z0-9_-]{20,200}$/.test(value.p256dh) &&
    typeof value.auth === 'string' &&
    /^[A-Za-z0-9_-]{8,100}$/.test(value.auth)
  );
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isEmailTaken(error: unknown) {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return code === 'email_exists' || code === 'user_already_exists' || code === 'identity_already_exists';
}

function createApi(client: SupabaseClient): GroupApi {
  const urlCache = new Map<string, { expiresAtMs: number; url: string }>();

  // Runs one server call and turns every failure into a GroupApiError.
  async function call<T>(run: () => PromiseLike<ServerResult>, parse: (data: unknown) => T | undefined) {
    let result: ServerResult;
    try {
      result = await run();
    } catch (error) {
      throw new GroupApiError(toGroupApiErrorCode(error));
    }
    if (result.error) throw new GroupApiError(toGroupApiErrorCode(result.error));
    const parsed = parse(result.data);
    if (parsed === undefined) throw new GroupApiError('UNKNOWN');
    return parsed;
  }

  const rpc = <T>(
    name: string,
    args: Record<string, unknown>,
    parse: (data: unknown) => T | undefined,
  ) => call(() => client.rpc(name, args), parse);

  const uuidResult = (data: unknown) => (isUuid(data) ? data : undefined);
  const stringResult = (data: unknown) =>
    typeof data === 'string' && data.length > 0 ? data : undefined;

  // Runs one Supabase Auth call and turns every failure into a GroupApiError.
  async function auth<T extends { error: unknown }>(run: () => Promise<T>): Promise<T> {
    let result: T;
    try {
      result = await run();
    } catch (error) {
      throw new GroupApiError(toGroupApiErrorCode(error));
    }
    if (result.error) throw new GroupApiError(toGroupApiErrorCode(result.error));
    return result;
  }

  async function getAuthState(): Promise<GroupAuthState> {
    const { data } = await auth(() => client.auth.getSession());
    const user = data.session?.user;
    if (!user) return { status: 'signed-out' };
    const guest = user.is_anonymous === true;
    return user.email
      ? { email: user.email, guest, status: 'signed-in' }
      : { guest, status: 'signed-in' };
  }

  async function ensureSession() {
    const state = await getAuthState();
    if (state.status === 'signed-out') throw new GroupApiError('SIGNED_OUT');
    return { memberId: await rpc('bootstrap_user', {}, uuidResult) };
  }

  // How the code for an address has to be confirmed: a guest adding an
  // address to their account ("link"), or a sign-in.
  let pendingEmail: { email: string; mode: 'link' | 'sign-in' } | undefined;

  async function requestEmailCode(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    if (!emailPattern.test(email)) throw new GroupApiError('INVALID_INPUT');
    const state = await getAuthState();
    if (state.status === 'signed-in' && state.guest) {
      let linkError: unknown;
      try {
        linkError = (await client.auth.updateUser({ email })).error;
      } catch (error) {
        throw new GroupApiError(toGroupApiErrorCode(error));
      }
      if (!linkError) {
        pendingEmail = { email, mode: 'link' };
        return;
      }
      // The address already has an account: sign in to that one instead.
      if (!isEmailTaken(linkError)) throw new GroupApiError(toGroupApiErrorCode(linkError));
    }
    await auth(() =>
      client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }),
    );
    pendingEmail = { email, mode: 'sign-in' };
  }

  async function verifyEmailCode(rawEmail: string, rawCode: string) {
    const email = rawEmail.trim().toLowerCase();
    const token = rawCode.replace(/\s+/g, '');
    if (!emailPattern.test(email) || !/^\d{6}$/.test(token)) {
      throw new GroupApiError('INVALID_INPUT');
    }
    const mode = pendingEmail?.email === email ? pendingEmail.mode : 'sign-in';
    await auth(() =>
      client.auth.verifyOtp({ email, token, type: mode === 'link' ? 'email_change' : 'email' }),
    );
    pendingEmail = undefined;
  }

  const select = <T>(
    table: string,
    filter: { column: string; value: string },
    orderBy: string,
    mapper: (row: unknown) => T | undefined,
  ) =>
    call(
      () =>
        client
          .from(table)
          .select('*')
          .eq(filter.column, filter.value)
          .order(orderBy, { ascending: true }),
      (data) => (Array.isArray(data) ? mapRows(data, mapper) : undefined),
    );

  // Stores one JPEG at <group_id>/<object_id>. An object that is already
  // there (a retry) is not an error.
  async function uploadJpeg(groupId: string, objectId: string, jpegDataUri: string) {
    const bytes = dataUriToJpegBytes(jpegDataUri);
    await uploadObject(groupId, objectId, bytes, 'image/jpeg');
  }

  // A post's picture: a JPEG photo or a loop GIF.
  async function uploadPostImage(groupId: string, objectId: string, dataUri: string) {
    const image = dataUriToPostImage(dataUri);
    await uploadObject(groupId, objectId, image?.bytes, image?.contentType ?? 'image/jpeg');
  }

  async function uploadObject(
    groupId: string,
    objectId: string,
    bytes: Uint8Array | undefined,
    contentType: 'image/jpeg' | 'image/gif',
  ) {
    if (!bytes || !isUuid(groupId) || !isUuid(objectId)) {
      throw new GroupApiError('INVALID_INPUT');
    }
    let uploadError: unknown;
    try {
      const upload = await client.storage
        .from(photoBucket)
        .upload(`${groupId}/${objectId}`, bytes, {
          contentType,
          upsert: false,
        });
      uploadError = upload.error;
    } catch (error) {
      throw new GroupApiError(toGroupApiErrorCode(error));
    }
    if (uploadError && !isAlreadyExists(uploadError)) {
      throw new GroupApiError(toGroupApiErrorCode(uploadError));
    }
  }

  return {
    ensureSession,

    listGroups: () =>
      call(
        () => client.from('group_details').select('*').order('created_at'),
        (data) => (Array.isArray(data) ? mapRows(data, mapGroupSummary) : undefined),
      ),

    createGroup: ({ name, displayName, timezone }) =>
      rpc(
        'create_group',
        { p_name: name, p_display_name: displayName, p_timezone: timezone },
        uuidResult,
      ),

    createInvite: (groupId) =>
      rpc('create_invite', { p_group_id: groupId }, stringResult),

    claimInvite: (token, displayName) =>
      rpc('claim_invite', { p_token: token, p_display_name: displayName }, uuidResult),

    getToday: (groupId) =>
      rpc('group_today', { p_group_id: groupId }, (data) =>
        typeof data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : undefined,
      ),

    listMembers: (groupId) =>
      select('group_members', { column: 'group_id', value: groupId }, 'joined_at', mapGroupMember),

    listPosts: (groupId) =>
      select('posts', { column: 'group_id', value: groupId }, 'created_at', mapGroupPost),

    listZines: (groupId) =>
      select('zines', { column: 'group_id', value: groupId }, 'created_at', mapGroupZine),

    listZinePages: (zineId) =>
      select('zine_pages', { column: 'zine_id', value: zineId }, 'position', mapGroupZinePage),

    listApprovals: (zineId) =>
      select('zine_approvals', { column: 'zine_id', value: zineId }, 'approved_at', mapGroupApproval),

    async uploadPost(groupId, jpegDataUri, postId = newUuid(), caption) {
      // A retry of the same post id finds its object already stored; that is
      // fine, because create_post is idempotent for the same id.
      await uploadPostImage(groupId, postId, jpegDataUri);
      return rpc(
        'create_post',
        { p_caption: caption ?? null, p_group_id: groupId, p_post_id: postId },
        mapGroupPost,
      );
    },

    getClock: (groupId) => rpc('group_clock', { p_group_id: groupId }, mapGroupClock),

    listNotifications: () =>
      rpc('list_notifications', {}, (data) =>
        Array.isArray(data) ? mapRows(data, mapGroupNotification) : undefined,
      ),

    async markNotificationsRead() {
      await call(
        () => client.rpc('mark_notifications_read', {}),
        () => true,
      );
    },

    getAuthState,
    requestEmailCode,
    verifyEmailCode,

    async signInAsGuest() {
      await auth(() => client.auth.signInAnonymously());
    },

    async signOut() {
      pendingEmail = undefined;
      // Only this browser is signed out; other devices stay signed in.
      await auth(() => client.auth.signOut({ scope: 'local' }));
    },

    addZinePages: (zineId, postIds) =>
      rpc('add_zine_pages', { p_post_ids: [...postIds], p_zine_id: zineId }, (data) =>
        typeof data === 'number' && Number.isSafeInteger(data) && data >= 1 ? data : undefined,
      ),

    async getProfile() {
      // The function answers null before the first Group, which is not an error.
      let result: ServerResult;
      try {
        result = await client.rpc('get_profile', {});
      } catch (error) {
        throw new GroupApiError(toGroupApiErrorCode(error));
      }
      if (result.error) throw new GroupApiError(toGroupApiErrorCode(result.error));
      return result.data === null ? undefined : mapGroupProfile(result.data);
    },

    listReactions: (groupId) =>
      select('post_reactions', { column: 'group_id', value: groupId }, 'created_at', mapPostReaction),

    listGroupChats: () =>
      rpc('list_group_chats', {}, (data) =>
        Array.isArray(data) ? mapRows(data, mapGroupChat) : undefined,
      ),

    listGroupMessages: (groupId) => {
      if (!isUuid(groupId)) return Promise.reject(new GroupApiError('INVALID_INPUT'));
      return rpc('list_group_messages', { p_group_id: groupId }, (data) =>
        Array.isArray(data) ? mapRows(data, mapChatMessage) : undefined,
      );
    },

    sendGroupMessage: (groupId, body, postId, messageId = newUuid()) =>
      rpc(
        'send_group_message',
        { p_body: body, p_group_id: groupId, p_message_id: messageId, p_post_id: postId ?? null },
        mapChatMessage,
      ),

    async markGroupChatRead(groupId) {
      await call(
        () => client.rpc('mark_group_chat_read', { p_group_id: groupId }),
        () => true,
      );
    },

    async listPhotoFingerprints(groupId) {
      if (!isUuid(groupId)) throw new GroupApiError('INVALID_INPUT');
      // Storage keeps an ETag (an MD5 of the bytes for a one-part upload)
      // and the size of every object the Member may read.
      const found: Record<string, string> = {};
      for (let offset = 0; ; offset += storageListPageSize) {
        const page = await call(
          () =>
            client.storage.from(photoBucket).list(groupId, {
              limit: storageListPageSize,
              offset,
              sortBy: { column: 'name', order: 'asc' },
            }),
          (data) => (Array.isArray(data) ? data : undefined),
        );
        for (const item of page) {
          const metadata: unknown = item.metadata;
          if (typeof metadata !== 'object' || metadata === null) continue;
          const { eTag, size } = metadata as { eTag?: unknown; size?: unknown };
          if (typeof eTag === 'string' && eTag !== '' && typeof size === 'number') {
            found[`${groupId}/${item.name}`] = `${eTag}:${size}`;
          }
        }
        if (page.length < storageListPageSize) return found;
      }
    },

    listPostLayers: (groupId) =>
      select('post_layers', { column: 'group_id', value: groupId }, 'created_at', mapPostLayer),

    savePostLayer: (postId, expectedRevision, decoration) =>
      rpc(
        'save_post_layer',
        { p_decoration: decoration, p_expected_revision: expectedRevision, p_post_id: postId },
        mapSavePostLayerResult,
      ),

    async setGroupIcon(groupId, jpegDataUri, iconId = newUuid()) {
      await uploadJpeg(groupId, iconId, jpegDataUri);
      return rpc('set_group_icon', { p_group_id: groupId, p_icon_id: iconId }, stringResult);
    },

    setProfileName: (displayName) =>
      rpc('set_profile_name', { p_display_name: displayName }, stringResult),

    async setProfileAvatar(jpegDataUri, avatarId = newUuid()) {
      // The icon lives in the caller's own folder, readable by people who
      // share a Group with them.
      const { memberId } = await ensureSession();
      await uploadJpeg(memberId, avatarId, jpegDataUri);
      return rpc('set_profile_avatar', { p_avatar_id: avatarId }, stringResult);
    },

    async setReaction(postId, emoji) {
      await call(
        () => client.rpc('set_post_reaction', { p_emoji: emoji ?? null, p_post_id: postId }),
        () => true,
      );
    },

    async savePushSubscription({ auth: authSecret, endpoint, p256dh }) {
      if (!isPushSubscriptionKeys({ auth: authSecret, endpoint, p256dh })) {
        throw new GroupApiError('INVALID_INPUT');
      }
      await call(
        () =>
          client.rpc('save_push_subscription', {
            p_auth: authSecret,
            p_endpoint: endpoint,
            p_p256dh: p256dh,
          }),
        () => true,
      );
    },

    async removePushSubscription(endpoint) {
      await call(
        () => client.rpc('delete_push_subscription', { p_endpoint: endpoint }),
        () => true,
      );
    },

    async removePost(postId) {
      await call(
        () => client.rpc('remove_post', { p_post_id: postId }),
        () => true,
      );
    },

    renameZine: (zineId, title) =>
      rpc('rename_zine', { p_title: title, p_zine_id: zineId }, (data) =>
        typeof data === 'number' && Number.isSafeInteger(data) && data >= 1 ? data : undefined,
      ),

    async setAvatar(groupId, jpegDataUri, avatarId = newUuid()) {
      await uploadJpeg(groupId, avatarId, jpegDataUri);
      return rpc(
        'set_member_avatar',
        { p_avatar_id: avatarId, p_group_id: groupId },
        stringResult,
      );
    },

    async getPhotoUrls(objectPaths) {
      const nowMs = Date.now();
      const urls: Record<string, string> = {};
      const missing: string[] = [];
      for (const path of new Set(objectPaths)) {
        const cached = urlCache.get(path);
        if (cached && cached.expiresAtMs - signedUrlRefreshMarginMs > nowMs) {
          urls[path] = cached.url;
        } else {
          missing.push(path);
        }
      }
      if (missing.length === 0) return urls;

      const signed = await call(
        () => client.storage.from(photoBucket).createSignedUrls(missing, signedUrlSeconds),
        (data) => (Array.isArray(data) ? data : undefined),
      );
      for (const entry of signed) {
        if (
          typeof entry === 'object' &&
          entry !== null &&
          typeof entry.path === 'string' &&
          typeof entry.signedUrl === 'string' &&
          !entry.error &&
          missing.includes(entry.path)
        ) {
          urlCache.set(entry.path, {
            expiresAtMs: nowMs + signedUrlSeconds * 1000,
            url: entry.signedUrl,
          });
          urls[entry.path] = entry.signedUrl;
        }
      }
      return urls;
    },

    async createZine(groupId, title, postIds, zineId = newUuid()) {
      if (!isUuid(zineId)) throw new GroupApiError('INVALID_INPUT');
      await rpc(
        'create_zine',
        { p_zine_id: zineId, p_group_id: groupId, p_title: title, p_post_ids: postIds },
        uuidResult,
      );
      return zineId;
    },

    acquirePageLock: (pageId) =>
      rpc('acquire_page_lock', { p_page_id: pageId }, mapPageLockResult),

    async releasePageLock(pageId) {
      await call(
        () => client.rpc('release_page_lock', { p_page_id: pageId }),
        () => true,
      );
    },

    savePage: (pageId, expectedRevision, decoration) =>
      rpc(
        'save_page',
        {
          p_page_id: pageId,
          p_expected_revision: expectedRevision,
          p_decoration: decoration,
        },
        mapSavePageResult,
      ),

    approveZine: (zineId, zineRevision) =>
      rpc(
        'approve_zine',
        { p_zine_id: zineId, p_zine_revision: zineRevision },
        mapApproveZineResult,
      ),
  };
}

function isAlreadyExists(error: unknown) {
  if (typeof error !== 'object' || error === null) return false;
  const { message, statusCode } = error as Record<string, unknown>;
  return (
    statusCode === '409' ||
    statusCode === 409 ||
    (typeof message === 'string' && /already exists|duplicate/i.test(message))
  );
}
