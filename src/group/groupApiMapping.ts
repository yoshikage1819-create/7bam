import {
  createPageDecorationSnapshot,
  validatePageDecorationSnapshot,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema.ts';
import { isReactionEmoji, type PostReaction } from './groupReactions.ts';

// Pure mappers for rows and RPC results that come back from the Server. The
// Server is untrusted input here: anything malformed becomes undefined (or is
// dropped from a list) and is never repaired or defaulted.
export const maxJpegBytes = 1_000_000;
// A loop GIF post: several frames, so it may be larger than a photo.
export const maxGifBytes = 3_000_000;

// iconPath is the Storage path of the Group's icon photo, when one is set.
export type GroupSummary = { id: string; name: string; timezone: string; iconPath?: string };
// The caller's own name and icon, the same in every Group.
export type GroupProfile = { avatarPath?: string; displayName: string };
// avatarPath is the Storage path of the Member's icon photo, when they set one.
export type GroupMember = { memberId: string; displayName: string; avatarPath?: string };
export type GroupPost = {
  id: string;
  groupId: string;
  authorId: string;
  kind: 'theme' | 'other';
  localDate: string;
  objectPath: string;
  createdAt: string;
  // Which of the day's three Themes a Theme post answers (1 morning, 2
  // daytime, 3 evening). Absent on Other posts.
  themeSlot?: 1 | 2 | 3;
  // One short line the author added, when they did.
  caption?: string;
};
export type GroupClock = { slot: 1 | 2 | 3; today: string };
export type GroupNotification = {
  id: string;
  groupId: string;
  groupName: string;
  kind: 'post' | 'zine_created' | 'zine_completed' | 'member_joined' | 'reaction' | 'theme';
  actorName?: string;
  postId?: string;
  zineId?: string;
  zineTitle?: string;
  // The Theme that began, on a 'theme' notification.
  themeDate?: string;
  themeSlot?: 1 | 2 | 3;
  createdAt: string;
  read: boolean;
};
// Who is using the app. A guest has no email yet and exists only in this
// browser; a Member with an email can sign in again anywhere.
export type GroupAuthState =
  | { status: 'signed-out' }
  | { status: 'signed-in'; email?: string; guest: boolean };
export type GroupZine = {
  id: string;
  groupId: string;
  title: string;
  status: 'editing' | 'completed';
  revision: number;
  createdBy: string;
  createdAt: string;
  completedAt?: string;
};
export type GroupZinePage = {
  id: string;
  zineId: string;
  position: number;
  postId: string;
  decoration: PageDecorationSnapshot;
  revision: number;
  lockHolder?: string;
  lockExpiresAt?: string;
};
export type GroupApproval = { memberId: string; zineRevision: number };
// One Member's doodles and Stickers over a post's photo. Everyone's layers
// are shown stacked; each Member changes only their own.
export type PostLayer = {
  postId: string;
  memberId: string;
  decoration: PageDecorationSnapshot;
  revision: number;
  createdAt: string;
};
// decoration is what the Server holds now: on a mismatch, the newer layer.
export type SavePostLayerResult = {
  saved: boolean;
  revision: number;
  decoration?: PageDecorationSnapshot;
};
export type PageLockResult = {
  acquired: boolean;
  zineStatus: 'editing' | 'completed';
  revision: number;
  decoration: PageDecorationSnapshot;
  lockHolder?: string;
  lockExpiresAt?: string;
};
export type SavePageResult = {
  saved: boolean;
  reason?: 'completed' | 'lock-lost' | 'stale-revision';
  revision: number;
};
export type ApproveZineResult = {
  status: 'editing' | 'completed';
  reason?: 'completed' | 'stale-revision' | 'editing-in-progress';
  approved: number;
  required: number;
};
export type GroupApiErrorCode =
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'LIMIT_REACHED'
  | 'NETWORK'
  | 'NOT_CONFIGURED'
  | 'SIGNED_OUT'
  | 'UNKNOWN';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

// <group uuid>/<object uuid>, the only shape the photo bucket accepts.
function isObjectPath(value: string) {
  const [groupId, objectId, ...rest] = value.split('/');
  return rest.length === 0 && isUuid(groupId) && isUuid(objectId);
}

export function mapGroupSummary(row: unknown): GroupSummary | undefined {
  if (!isRecord(row)) return undefined;
  const { group_id: id, icon_path: iconPath, name, timezone } = row;
  if (!isUuid(id) || !isNonEmptyString(name) || !isNonEmptyString(timezone)) return undefined;
  return typeof iconPath === 'string' && isObjectPath(iconPath)
    ? { iconPath, id, name, timezone }
    : { id, name, timezone };
}

export function mapGroupProfile(value: unknown): GroupProfile | undefined {
  if (!isRecord(value)) return undefined;
  const { avatar_path: avatarPath, display_name: displayName } = value;
  if (!isNonEmptyString(displayName)) return undefined;
  return typeof avatarPath === 'string' && isObjectPath(avatarPath)
    ? { avatarPath, displayName }
    : { displayName };
}

export function mapPostReaction(row: unknown): PostReaction | undefined {
  if (!isRecord(row)) return undefined;
  const { emoji, member_id: memberId, post_id: postId } = row;
  return isUuid(memberId) && isUuid(postId) && isReactionEmoji(emoji)
    ? { emoji, memberId, postId }
    : undefined;
}

export function mapGroupMember(row: unknown): GroupMember | undefined {
  if (!isRecord(row)) return undefined;
  const { avatar_path: avatarPath, member_id: memberId, display_name: displayName } = row;
  if (!isUuid(memberId) || !isNonEmptyString(displayName)) return undefined;
  // A project without the icon column, or a malformed path, simply has no icon.
  return typeof avatarPath === 'string' && isObjectPath(avatarPath)
    ? { avatarPath, displayName, memberId }
    : { displayName, memberId };
}

export function mapGroupPost(row: unknown): GroupPost | undefined {
  if (!isRecord(row)) return undefined;
  const {
    id,
    group_id: groupId,
    author_id: authorId,
    kind,
    group_local_date: localDate,
    object_path: objectPath,
    created_at: createdAt,
    theme_slot: themeSlot,
    caption,
  } = row;
  if (
    !isUuid(id) ||
    !isUuid(groupId) ||
    !isUuid(authorId) ||
    (kind !== 'theme' && kind !== 'other') ||
    typeof localDate !== 'string' ||
    !datePattern.test(localDate) ||
    !isNonEmptyString(objectPath) ||
    !isNonEmptyString(createdAt)
  ) {
    return undefined;
  }
  const post: GroupPost = { id, groupId, authorId, kind, localDate, objectPath, createdAt };
  // A Theme post made before slots existed, or read from an older project,
  // belongs to the morning Theme.
  if (kind === 'theme') post.themeSlot = isSlot(themeSlot) ? themeSlot : 1;
  if (typeof caption === 'string' && caption.trim().length > 0 && caption.length <= 80) {
    post.caption = caption;
  }
  return post;
}

function isSlot(value: unknown): value is 1 | 2 | 3 {
  return value === 1 || value === 2 || value === 3;
}

export function mapGroupClock(value: unknown): GroupClock | undefined {
  if (!isRecord(value)) return undefined;
  const { local_date: today, slot } = value;
  return typeof today === 'string' && datePattern.test(today) && isSlot(slot)
    ? { slot, today }
    : undefined;
}

const notificationKinds = [
  'post',
  'zine_created',
  'zine_completed',
  'member_joined',
  'reaction',
  'theme',
] as const;

export function mapGroupNotification(row: unknown): GroupNotification | undefined {
  if (!isRecord(row)) return undefined;
  const {
    id,
    group_id: groupId,
    group_name: groupName,
    kind,
    actor_name: actorName,
    post_id: postId,
    zine_id: zineId,
    zine_title: zineTitle,
    theme_date: themeDate,
    theme_slot: themeSlot,
    created_at: createdAt,
    read,
  } = row;
  const knownKind = notificationKinds.find((candidate) => candidate === kind);
  if (
    !isUuid(id) ||
    !isUuid(groupId) ||
    !isNonEmptyString(groupName) ||
    !knownKind ||
    !isNonEmptyString(createdAt) ||
    typeof read !== 'boolean'
  ) {
    return undefined;
  }
  // A Theme notification without its Theme cannot say anything.
  const hasTheme = typeof themeDate === 'string' && datePattern.test(themeDate) && isSlot(themeSlot);
  if (knownKind === 'theme' && !hasTheme) return undefined;
  const notification: GroupNotification = {
    createdAt,
    groupId,
    groupName,
    id,
    kind: knownKind,
    read,
  };
  if (isNonEmptyString(actorName)) notification.actorName = actorName;
  if (isUuid(postId)) notification.postId = postId;
  if (isUuid(zineId)) notification.zineId = zineId;
  if (isNonEmptyString(zineTitle)) notification.zineTitle = zineTitle;
  if (knownKind === 'theme' && hasTheme) {
    notification.themeDate = themeDate;
    notification.themeSlot = themeSlot;
  }
  return notification;
}

export function mapGroupZine(row: unknown): GroupZine | undefined {
  if (!isRecord(row)) return undefined;
  const {
    id,
    group_id: groupId,
    title,
    status,
    revision,
    created_by: createdBy,
    created_at: createdAt,
    completed_at: completedAt,
  } = row;
  if (
    !isUuid(id) ||
    !isUuid(groupId) ||
    !isNonEmptyString(title) ||
    (status !== 'editing' && status !== 'completed') ||
    !isPositiveInteger(revision) ||
    !isUuid(createdBy) ||
    !isNonEmptyString(createdAt) ||
    !isOptionalString(completedAt)
  ) {
    return undefined;
  }
  return {
    id,
    groupId,
    title,
    status,
    revision,
    createdBy,
    createdAt,
    ...(typeof completedAt === 'string' ? { completedAt } : {}),
  };
}

export function mapGroupZinePage(row: unknown): GroupZinePage | undefined {
  if (!isRecord(row)) return undefined;
  const {
    id,
    zine_id: zineId,
    position,
    post_id: postId,
    decoration: rawDecoration,
    revision,
    lock_holder: lockHolder,
    lock_expires_at: lockExpiresAt,
  } = row;
  if (
    !isUuid(id) ||
    !isUuid(zineId) ||
    !isPositiveInteger(position) ||
    !isUuid(postId) ||
    !isPositiveInteger(revision) ||
    !isOptionalUuid(lockHolder) ||
    !isOptionalString(lockExpiresAt)
  ) {
    return undefined;
  }
  const decoration = rebuildDecoration(rawDecoration);
  if (!decoration) return undefined;
  return {
    id,
    zineId,
    position,
    postId,
    decoration,
    revision,
    ...(typeof lockHolder === 'string' ? { lockHolder } : {}),
    ...(typeof lockExpiresAt === 'string' ? { lockExpiresAt } : {}),
  };
}

export function mapGroupApproval(row: unknown): GroupApproval | undefined {
  if (!isRecord(row)) return undefined;
  const { member_id: memberId, zine_revision: zineRevision } = row;
  return isUuid(memberId) && isPositiveInteger(zineRevision)
    ? { memberId, zineRevision }
    : undefined;
}

// The jsonb returned by acquire_page_lock uses camelCase keys.
export function mapPageLockResult(value: unknown): PageLockResult | undefined {
  if (!isRecord(value)) return undefined;
  const { acquired, zineStatus, revision, lockHolder, lockExpiresAt } = value;
  if (
    typeof acquired !== 'boolean' ||
    (zineStatus !== 'editing' && zineStatus !== 'completed') ||
    !isPositiveInteger(revision) ||
    !isOptionalUuid(lockHolder) ||
    !isOptionalString(lockExpiresAt)
  ) {
    return undefined;
  }
  const decoration = rebuildDecoration(value.decoration);
  if (!decoration) return undefined;
  return {
    acquired,
    zineStatus,
    revision,
    decoration,
    ...(typeof lockHolder === 'string' ? { lockHolder } : {}),
    ...(typeof lockExpiresAt === 'string' ? { lockExpiresAt } : {}),
  };
}

export function mapSavePageResult(value: unknown): SavePageResult | undefined {
  if (!isRecord(value)) return undefined;
  const { saved, reason, revision } = value;
  if (
    typeof saved !== 'boolean' ||
    !isPositiveInteger(revision) ||
    (reason !== undefined &&
      reason !== null &&
      reason !== 'completed' &&
      reason !== 'lock-lost' &&
      reason !== 'stale-revision')
  ) {
    return undefined;
  }
  // saved and reason are mutually exclusive.
  if (saved === (typeof reason === 'string')) return undefined;
  return { saved, revision, ...(typeof reason === 'string' ? { reason } : {}) };
}

export function mapPostLayer(row: unknown): PostLayer | undefined {
  if (!isRecord(row)) return undefined;
  const { created_at: createdAt, decoration: raw, member_id: memberId, post_id: postId, revision } = row;
  if (!isUuid(postId) || !isUuid(memberId) || !isPositiveInteger(revision) || !isNonEmptyString(createdAt)) {
    return undefined;
  }
  const decoration = rebuildLayer(raw);
  return decoration ? { createdAt, decoration, memberId, postId, revision } : undefined;
}

export function mapSavePostLayerResult(value: unknown): SavePostLayerResult | undefined {
  if (!isRecord(value)) return undefined;
  const { decoration: raw, revision, saved } = value;
  if (typeof saved !== 'boolean' || !isNonNegativeInteger(revision)) return undefined;
  if (raw === undefined || raw === null) {
    // A saved layer always comes back; only "you have none" has no layer.
    return saved || revision > 0 ? undefined : { revision, saved };
  }
  const decoration = rebuildLayer(raw);
  return decoration ? { decoration, revision, saved } : undefined;
}

export function mapApproveZineResult(
  value: unknown,
): ApproveZineResult | undefined {
  if (!isRecord(value)) return undefined;
  const { status, reason, approved, required } = value;
  if (
    (status !== 'editing' && status !== 'completed') ||
    (reason !== undefined &&
      reason !== null &&
      reason !== 'completed' &&
      reason !== 'stale-revision' &&
      reason !== 'editing-in-progress') ||
    !isNonNegativeInteger(approved) ||
    !isNonNegativeInteger(required)
  ) {
    return undefined;
  }
  return {
    status,
    approved,
    required,
    ...(typeof reason === 'string' ? { reason } : {}),
  };
}

export function mapRows<T>(
  rows: unknown,
  mapper: (row: unknown) => T | undefined,
): T[] {
  if (!Array.isArray(rows)) return [];
  const mapped: T[] = [];
  for (const row of rows) {
    const value = mapper(row);
    if (value !== undefined) mapped.push(value);
  }
  return mapped;
}

// The SQL functions raise exactly these messages; any other server text is
// intentionally never surfaced to callers.
// Supabase Auth answers for a code that is wrong or too old, or an address
// that is not an email address.
const invalidInputCodes = new Set([
  'otp_expired',
  'validation_failed',
  'email_address_invalid',
  'invalid_credentials',
]);
// Too many emails or attempts in a short time.
const limitCodes = new Set(['over_email_send_rate_limit', 'over_request_rate_limit']);

const notConfiguredCodes = new Set([
  'anonymous_provider_disabled', // Supabase Auth
  'email_provider_disabled', // Supabase Auth: email sign-in is off
  'otp_disabled',
  'signup_disabled',
  'email_address_not_authorized', // built-in mailer only sends to the project team
  'PGRST202', // PostgREST: function not found
  'PGRST205', // PostgREST: table not found
  '42P01', // Postgres: undefined table
  '42883', // Postgres: undefined function
]);

export function toGroupApiErrorCode(error: unknown): GroupApiErrorCode {
  if (error instanceof TypeError) return 'NETWORK';
  if (!isRecord(error)) return 'UNKNOWN';

  const { message, status } = error;
  if (
    message === 'NOT_FOUND' ||
    message === 'INVALID_INPUT' ||
    message === 'LIMIT_REACHED'
  ) {
    return message;
  }
  // The project itself is not ready: anonymous sign-in is off, or the tables
  // and functions of the migrations are not there yet.
  if (typeof error.code === 'string' && notConfiguredCodes.has(error.code)) {
    return 'NOT_CONFIGURED';
  }
  if (typeof error.code === 'string' && invalidInputCodes.has(error.code)) return 'INVALID_INPUT';
  if (typeof error.code === 'string' && limitCodes.has(error.code)) return 'LIMIT_REACHED';
  if (status === 0) return 'NETWORK';
  if (
    typeof message === 'string' &&
    /fetch|network/i.test(message)
  ) {
    return 'NETWORK';
  }
  return 'UNKNOWN';
}

export function dataUriToJpegBytes(dataUri: string): Uint8Array | undefined {
  return dataUriToBytes(dataUri, 'data:image/jpeg;base64,', maxJpegBytes);
}

// A post's picture: a JPEG photo or a loop GIF, with its content type.
export function dataUriToPostImage(
  dataUri: string,
): { bytes: Uint8Array; contentType: 'image/jpeg' | 'image/gif' } | undefined {
  const jpeg = dataUriToJpegBytes(dataUri);
  if (jpeg) return { bytes: jpeg, contentType: 'image/jpeg' };
  const gif = dataUriToBytes(dataUri, 'data:image/gif;base64,', maxGifBytes);
  // A GIF file starts with "GIF8".
  if (gif && gif.length > 6 && gif[0] === 0x47 && gif[1] === 0x49 && gif[2] === 0x46 && gif[3] === 0x38) {
    return { bytes: gif, contentType: 'image/gif' };
  }
  return undefined;
}

function dataUriToBytes(dataUri: string, prefix: string, maxBytes: number): Uint8Array | undefined {
  if (typeof dataUri !== 'string' || !dataUri.startsWith(prefix)) {
    return undefined;
  }
  const encoded = dataUri.slice(prefix.length);
  // Reject oversize before decoding: 4 base64 characters carry at most 3 bytes.
  if (
    encoded.length === 0 ||
    encoded.length % 4 !== 0 ||
    encoded.length > Math.ceil(maxBytes / 3) * 4 + 4 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)
  ) {
    return undefined;
  }
  try {
    const binary = atob(encoded);
    if (binary.length === 0 || binary.length > maxBytes) return undefined;
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return undefined;
  }
}

// createPageDecorationSnapshot fills missing parts with defaults, so the exact
// shape is checked first: a malformed decoration must never turn into an empty one.
function rebuildDecoration(value: unknown) {
  return validatePageDecorationSnapshot(value)
    ? createPageDecorationSnapshot(value)
    : undefined;
}

// A layer has no design: only lines and Stickers over the photo.
function rebuildLayer(value: unknown) {
  if (!validatePageDecorationSnapshot(value) || value.design !== undefined) return undefined;
  return createPageDecorationSnapshot({
    bundledStickerPlacements: value.bundledStickerPlacements,
    doodleLayer: value.doodleLayer,
  });
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isOptionalString(value: unknown) {
  return value === undefined || value === null || isNonEmptyString(value);
}

function isOptionalUuid(value: unknown) {
  return value === undefined || value === null || isUuid(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// Group chats
// ---------------------------------------------------------------------------

// The photo a chat message is about. objectPath is gone once it was taken back.
export type ChatPost = {
  authorId: string;
  authorName?: string;
  id: string;
  objectPath?: string;
  removed: boolean;
};
export type ChatMessage = {
  body: string;
  createdAt: string;
  fromMe: boolean;
  groupId: string;
  id: string;
  post?: ChatPost;
  senderAvatarPath?: string;
  senderId: string;
  senderName?: string;
};
// The chat of one Group the viewer is in.
export type GroupChat = {
  groupId: string;
  groupName: string;
  iconPath?: string;
  lastAt?: string;
  lastBody?: string;
  lastFromMe: boolean;
  lastHasPost: boolean;
  lastSenderName?: string;
  // Something someone else wrote since the viewer last looked.
  unread: boolean;
};

function mapChatPost(value: unknown): ChatPost | undefined {
  if (!isRecord(value)) return undefined;
  const { author_id: authorId, author_name: authorName, id, object_path: objectPath, removed } = value;
  if (!isUuid(id) || !isUuid(authorId)) return undefined;
  const post: ChatPost = { authorId, id, removed: removed === true };
  if (isNonEmptyString(authorName)) post.authorName = authorName;
  if (typeof objectPath === 'string' && isObjectPath(objectPath)) post.objectPath = objectPath;
  return post;
}

export function mapChatMessage(row: unknown): ChatMessage | undefined {
  if (!isRecord(row)) return undefined;
  const {
    body,
    created_at: createdAt,
    from_me: fromMe,
    group_id: groupId,
    id,
    post,
    sender_avatar_path: senderAvatarPath,
    sender_id: senderId,
    sender_name: senderName,
  } = row;
  if (
    !isUuid(id) ||
    !isUuid(groupId) ||
    !isUuid(senderId) ||
    !isNonEmptyString(body) ||
    !isNonEmptyString(createdAt) ||
    typeof fromMe !== 'boolean'
  ) {
    return undefined;
  }
  const message: ChatMessage = { body, createdAt, fromMe, groupId, id, senderId };
  if (isNonEmptyString(senderName)) message.senderName = senderName;
  if (typeof senderAvatarPath === 'string' && isObjectPath(senderAvatarPath)) {
    message.senderAvatarPath = senderAvatarPath;
  }
  const mapped = mapChatPost(post);
  if (mapped) message.post = mapped;
  return message;
}

export function mapGroupChat(row: unknown): GroupChat | undefined {
  if (!isRecord(row)) return undefined;
  const {
    group_id: groupId,
    group_name: groupName,
    icon_path: iconPath,
    last_at: lastAt,
    last_body: lastBody,
    last_from_me: lastFromMe,
    last_has_post: lastHasPost,
    last_sender_name: lastSenderName,
    unread,
  } = row;
  if (!isUuid(groupId) || !isNonEmptyString(groupName) || typeof unread !== 'boolean') return undefined;
  const chat: GroupChat = {
    groupId,
    groupName,
    lastFromMe: lastFromMe === true,
    lastHasPost: lastHasPost === true,
    unread,
  };
  if (typeof iconPath === 'string' && isObjectPath(iconPath)) chat.iconPath = iconPath;
  if (isNonEmptyString(lastBody) && isNonEmptyString(lastAt)) {
    chat.lastBody = lastBody;
    chat.lastAt = lastAt;
    if (isNonEmptyString(lastSenderName)) chat.lastSenderName = lastSenderName;
  }
  return chat;
}
