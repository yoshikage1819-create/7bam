import type { PageDecorationSnapshot } from '../stickers/stickerSchema.ts';
import type {
  GroupApiErrorCode,
  GroupApproval,
  GroupMember,
  GroupPost,
  PageLockResult,
  SavePageResult,
} from './groupApiMapping.ts';

// Pure rules for the Group demo UI. Nothing here touches React, the network,
// or the clock, so every rule can be checked in plain Node.
export const groupNameMaxLength = 40;
export const inviteNoticeText =
  'このリンクで参加できるのは1人だけです。7日間有効です。人数分のリンクを作ってください。';
export const privacyNoticeText =
  'これはデモ版です。投稿した写真とZINEは、同じグループのメンバーだけが見られます。消してほしい写真があれば、招待してくれた人に伝えてください。';

const inviteTokenPattern = /^[0-9a-f]{64}$/;

// The second parameter makes LINE open the link in the phone's own browser
// instead of its in-app one; every other app ignores it.
export function buildInviteUrl(origin: string, pathname: string, token: string) {
  return `${origin}${pathname}?invite=${token}&openExternalBrowser=1`;
}

export function parseInviteToken(search: string): string | undefined {
  if (typeof search !== 'string') return undefined;
  const token = new URLSearchParams(search).get('invite');
  return token !== null && inviteTokenPattern.test(token) ? token : undefined;
}

export type ErrorContext =
  | 'load'
  | 'join'
  | 'create-group'
  | 'post'
  | 'zine'
  | 'save'
  | 'approve'
  | 'invite'
  | 'avatar'
  | 'remove-post'
  | 'rename'
  | 'auth-email'
  | 'auth-code'
  | 'notifications'
  | 'reaction'
  | 'group-icon'
  | 'add-pages'
  | 'layer'
  | 'message'
  | 'profile-name';

const failureLine: Record<ErrorContext, string> = {
  approve: '承認できませんでした。',
  avatar: 'アイコンを変えられませんでした。',
  'auth-code': 'コードを確認できませんでした。',
  'auth-email': 'コードを送れませんでした。',
  notifications: 'お知らせを読みこめませんでした。',
  reaction: 'リアクションできませんでした。',
  'group-icon': 'グループのアイコンを変えられませんでした。',
  'add-pages': '写真を追加できませんでした。',
  layer: '落書きを保存できませんでした。',
  message: 'メッセージを送れませんでした。',
  'profile-name': '名前を変えられませんでした。',
  'remove-post': '投稿を取り下げられませんでした。',
  rename: 'タイトルを変えられませんでした。',
  'create-group': 'グループを作れませんでした。',
  invite: '招待リンクを作れませんでした。',
  join: 'グループに参加できませんでした。',
  load: 'データを読みこめませんでした。表示中の内容は変わっていません。',
  post: '投稿できませんでした。写真は保存されていません。',
  save: '保存できませんでした。変更は保存されていません。',
  zine: 'ZINEを作れませんでした。',
};

const retryLine = 'もう一度ためしてください。';

// Short Japanese text for a failure. It never repeats a code or server text.
export function errorMessage(code: GroupApiErrorCode, context: ErrorContext) {
  const base = failureLine[context];

  switch (code) {
    case 'NETWORK':
      return `${base}通信を確認して、もう一度ためしてください。`;
    case 'NOT_CONFIGURED':
      return context === 'auth-email' || context === 'auth-code'
        ? `${base}メールでのログインがまだ準備できていません。`
        : `${base}この環境ではグループ機能が設定されていません。`;
    case 'SIGNED_OUT':
      return `${base}ログインしなおしてください。`;
    case 'NOT_FOUND':
      return context === 'join'
        ? 'この招待リンクは使えません。期限切れか、すでに使われています。招待してくれた人に新しいリンクを頼んでください。'
        : `${base}画面を更新してから、${retryLine}`;
    case 'LIMIT_REACHED':
      switch (context) {
        case 'post':
          return '今日の投稿は10枚までです。写真は保存されていません。明日また投稿できます。';
        case 'create-group':
          return 'グループは5つまで作れます。新しいグループは作れませんでした。';
        case 'join':
          return 'これ以上グループに参加できません。参加できるグループは5つまで、1つのグループは20人までです。';
        case 'invite':
          return '使われていない招待リンクが多すぎます。使われるか期限が切れてから、もう一度作ってください。';
        case 'add-pages':
          return `${base}1冊のZINEは8ページまでです。`;
        case 'layer':
          return `${base}これ以上は描きこめません。「もどす」で少し減らしてください。`;
        case 'auth-email':
        case 'auth-code':
          return `${base}少し時間をおいてから、もう一度ためしてください。`;
        default:
          return `${base}${retryLine}`;
      }
    case 'INVALID_INPUT':
      switch (context) {
        case 'join':
        case 'create-group':
          return `${base}入力を確認してください。ニックネームは20文字まで、グループ名は40文字までです。`;
        case 'zine':
          return `${base}写真は1〜8枚で、同じ写真は重ねて選べません。選びなおしてください。`;
        case 'post':
        case 'avatar':
        case 'group-icon':
          return `${base}別の写真でためしてください。`;
        case 'add-pages':
          return `${base}すでに入っている写真か、完成したZINEです。`;
        case 'profile-name':
          return `${base}名前は1〜20文字です。`;
        case 'save':
          return `${base}ページを読みこみなおしてください。`;
        case 'remove-post':
          return `${base}ZINEに使われている写真は取り下げられません。`;
        case 'auth-email':
          return `${base}メールアドレスを確認してください。`;
        case 'auth-code':
          return `${base}コードが違うか、期限が切れています。もう一度コードを送ってください。`;
        case 'rename':
          return `${base}タイトルは1〜30文字で、完成したZINEは変えられません。`;
        default:
          return `${base}${retryLine}`;
      }
    default:
      return `${base}${retryLine}`;
  }
}

// The Storage paths of the Members' icons, without duplicates, for ensureUrls.
export function memberAvatarPaths(members: readonly GroupMember[]): string[] {
  return [
    ...new Set(
      members.flatMap((member) => (member.avatarPath ? [member.avatarPath] : [])),
    ),
  ];
}

// The signed URL of a Member's icon once it is ready; undefined means "show the initial".
export function avatarUriOf(
  member: Pick<GroupMember, 'avatarPath'> | undefined,
  urls: Readonly<Record<string, string | undefined>>,
): string | undefined {
  return member?.avatarPath ? urls[member.avatarPath] : undefined;
}

// Group-level only: it never says who has not posted yet.
export function summarizeThemeProgress(
  posts: readonly GroupPost[],
  members: readonly GroupMember[],
  localDate: string,
): { postedCount: number; memberCount: number; label: string } {
  const memberIds = new Set(members.map((member) => member.memberId));
  const posted = new Set<string>();
  for (const post of posts) {
    if (
      post.kind === 'theme' &&
      post.localDate === localDate &&
      memberIds.has(post.authorId)
    ) {
      posted.add(post.authorId);
    }
  }
  const memberCount = memberIds.size;
  return {
    label:
      memberCount === 0
        ? '今日のTheme Postはまだありません'
        : `${memberCount}人中${posted.size}人が今日のTheme Postを投稿`,
    memberCount,
    postedCount: posted.size,
  };
}

// Today's posts by Members other than the viewer, newest first. Time is the
// only order: nothing here ranks, counts, or names who has not posted.
export function selectOthersTodayPosts(
  posts: readonly GroupPost[],
  today: string,
  memberId: string,
): GroupPost[] {
  return posts
    .filter((post) => post.localDate === today && post.authorId !== memberId)
    .sort((left, right) => {
      const leftTime = Date.parse(left.createdAt);
      const rightTime = Date.parse(right.createdAt);
      if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
        return rightTime - leftTime;
      }
      const byText = right.createdAt.localeCompare(left.createdAt);
      return byText !== 0 ? byText : right.id.localeCompare(left.id);
    });
}

// An approval only counts for the revision it was given on.
export function summarizeApprovals(
  approvals: readonly GroupApproval[],
  members: readonly GroupMember[],
  zineRevision: number,
): { approvedNames: string[]; approved: number; required: number } {
  const current = new Set(
    approvals
      .filter((approval) => approval.zineRevision === zineRevision)
      .map((approval) => approval.memberId),
  );
  const approvedNames = members
    .filter((member) => current.has(member.memberId))
    .map((member) => member.displayName);
  return {
    approved: approvedNames.length,
    approvedNames,
    required: members.length,
  };
}

export function formatMonthDay(localDate: string) {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(localDate);
  return match ? `${Number(match[1])}月${Number(match[2])}日` : '';
}

export function defaultZineTitle(localDate: string) {
  const monthDay = formatMonthDay(localDate);
  return monthDay ? `${monthDay}のZINE` : 'ZINE';
}

export type EditorSyncState = {
  mode: 'acquiring' | 'editable' | 'read-only';
  reason?: 'locked-by-other' | 'lock-lost' | 'stale-revision' | 'completed' | 'offline';
  revision: number; // last revision confirmed by the server
  saving: boolean;
  dirty: boolean; // local changes not yet confirmed
};

export type EditorSyncEvent =
  | { type: 'lock-result'; result: PageLockResult }
  | { type: 'local-change' }
  | { type: 'save-started' }
  | { type: 'save-result'; result: SavePageResult }
  | { type: 'request-failed' }
  | { type: 'save-recovered'; revision: number }
  | { type: 'save-rejected' }
  | { type: 'reset' };

export const initialEditorSyncState: EditorSyncState = {
  dirty: false,
  mode: 'acquiring',
  revision: 0,
  saving: false,
};

export function canEditPage(state: EditorSyncState) {
  return state.mode === 'editable';
}

export function reduceEditorSync(
  state: EditorSyncState,
  event: EditorSyncEvent,
): EditorSyncState {
  switch (event.type) {
    case 'reset':
      return initialEditorSyncState;

    case 'lock-result':
      return reduceLockResult(state, event.result);

    case 'local-change':
      return state.mode === 'editable' && !state.dirty
        ? { ...state, dirty: true }
        : state;

    case 'save-started':
      // The snapshot being sent is in flight; only changes made after this
      // point count as dirty.
      return state.mode === 'editable' && !state.saving
        ? { ...state, dirty: false, saving: true }
        : state;

    case 'save-result': {
      if (!state.saving) return state;
      const { result } = event;
      if (result.saved) {
        return { ...state, revision: result.revision, saving: false };
      }
      if (!result.reason) return state;
      // The page keeps its own revision so a later lock is still compared
      // against what these local changes were based on.
      return {
        ...state,
        dirty: true,
        mode: 'read-only',
        reason: result.reason,
        saving: false,
      };
    }

    case 'save-recovered':
      // A save whose answer was lost turned out to be on the server already.
      return { ...state, dirty: false, revision: event.revision, saving: false };

    case 'save-rejected':
      // The Server refused the content itself (too large). Sending it again
      // cannot help, so the page stays editable for the Member to trim.
      return state.saving ? { ...state, dirty: true, saving: false } : state;

    case 'request-failed':
      if (state.mode === 'read-only' && state.reason === 'completed') return state;
      return {
        ...state,
        // A request that failed in flight is never reported as saved.
        dirty: state.saving ? true : state.dirty,
        mode: 'read-only',
        reason: 'offline',
        saving: false,
      };
  }
}

function reduceLockResult(
  state: EditorSyncState,
  result: PageLockResult,
): EditorSyncState {
  if (!result.acquired || result.zineStatus !== 'editing') {
    const completed = result.zineStatus === 'completed';
    if (state.mode === 'editable') {
      return {
        ...state,
        mode: 'read-only',
        reason: completed ? 'completed' : 'lock-lost',
      };
    }
    // Local changes keep the reason they were lost for, except that a
    // completed ZINE always wins.
    const keepReason = state.dirty && state.reason !== undefined && !completed;
    return {
      ...state,
      mode: 'read-only',
      reason: keepReason ? state.reason : completed ? 'completed' : 'locked-by-other',
      revision: state.dirty ? state.revision : result.revision,
    };
  }

  if (state.mode === 'editable') {
    // Heartbeat: only the holder can save, so the revision must not move.
    // A newer revision means someone else changed the page in between, unless
    // our own save is in flight and the answer has not arrived yet.
    return result.revision > state.revision && !state.saving
      ? { ...state, mode: 'read-only', reason: 'stale-revision' }
      : state;
  }

  // Unsaved local changes were based on an older page; taking the lock again
  // would silently overwrite what someone else saved.
  if (state.dirty && result.revision !== state.revision) {
    return { ...state, mode: 'read-only', reason: 'stale-revision' };
  }

  return {
    dirty: state.dirty,
    mode: 'editable',
    revision: result.revision,
    saving: state.saving,
  };
}

export type RetryAfterUnknownSave =
  | { kind: 'already-saved'; revision: number }
  | { kind: 'stale' }
  | { kind: 'unchanged' };

// After a save whose outcome is unknown (the request failed in flight), the
// server's current page tells what happened: identical content means the save
// went through, a newer revision with other content means someone else moved
// the page on, and the same revision means nothing was saved.
export function resolveRetryAfterUnknownSave({
  expectedRevision,
  local,
  serverDecoration,
  serverRevision,
}: {
  expectedRevision: number;
  local: PageDecorationSnapshot;
  serverDecoration: PageDecorationSnapshot;
  serverRevision: number;
}): RetryAfterUnknownSave {
  if (sameJson(local, serverDecoration)) {
    return { kind: 'already-saved', revision: serverRevision };
  }
  return serverRevision > expectedRevision ? { kind: 'stale' } : { kind: 'unchanged' };
}

// Objects ignore key order and missing-versus-undefined keys; arrays do not
// ignore element order.
function sameJson(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => sameJson(item, right[index]))
    );
  }
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) {
    return false;
  }
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const keys = new Set([...Object.keys(leftRecord), ...Object.keys(rightRecord)]);
  for (const key of keys) {
    if (!sameJson(leftRecord[key], rightRecord[key])) return false;
  }
  return true;
}

// Milliseconds until the Group's local day ends (the next local midnight in
// its fixed timezone). The Server decides which day a post belongs to; this
// is only for showing how much of today is left.
export function msLeftInGroupDay(nowMs: number, timezone: string): number | undefined {
  if (!Number.isFinite(nowMs)) return undefined;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      second: '2-digit',
      timeZone: timezone,
    }).formatToParts(new Date(nowMs));
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const elapsed = (read('hour') * 60 + read('minute')) * 60 + read('second');
    if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= 86_400) return undefined;
    return (86_400 - elapsed) * 1000 - (((nowMs % 1000) + 1000) % 1000);
  } catch {
    return undefined;
  }
}

// "あと5時間" / "あと42分" / "まもなく日付が変わります". Hours are rounded down so
// the line never promises more time than there is.
export function formatTimeLeftToday(msLeft: number | undefined): string | undefined {
  if (msLeft === undefined || !Number.isFinite(msLeft) || msLeft < 0) return undefined;
  const minutes = Math.floor(msLeft / 60_000);
  if (minutes < 1) return 'まもなく日付が変わります';
  if (minutes < 60) return `今日はあと${minutes}分`;
  return `今日はあと${Math.floor(minutes / 60)}時間`;
}

export type ApprovalRow = { approved: boolean; member: GroupMember };

// One row per current Member for the review screen, approved first, each
// group in the order the Members are listed.
export function approvalRows(
  approvals: readonly GroupApproval[],
  members: readonly GroupMember[],
  zineRevision: number,
): ApprovalRow[] {
  const current = new Set(
    approvals
      .filter((approval) => approval.zineRevision === zineRevision)
      .map((approval) => approval.memberId),
  );
  const rows = members.map((member) => ({ approved: current.has(member.memberId), member }));
  return [...rows.filter((row) => row.approved), ...rows.filter((row) => !row.approved)];
}
