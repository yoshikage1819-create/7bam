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

export function buildInviteUrl(origin: string, pathname: string, token: string) {
  return `${origin}${pathname}?invite=${token}`;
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
  | 'invite';

const failureLine: Record<ErrorContext, string> = {
  approve: '承認できませんでした。',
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
      return `${base}この環境ではグループ機能が設定されていません。`;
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
          return `${base}別の写真でためしてください。`;
        case 'save':
          return `${base}ページを読みこみなおしてください。`;
        default:
          return `${base}${retryLine}`;
      }
    default:
      return `${base}${retryLine}`;
  }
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
    // A newer revision means someone else changed the page in between.
    return result.revision > state.revision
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
