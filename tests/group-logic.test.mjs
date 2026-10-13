import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

import {
  avatarUriOf,
  buildInviteUrl,
  canEditPage,
  defaultZineTitle,
  errorMessage,
  initialEditorSyncState,
  memberAvatarPaths,
  parseInviteToken,
  privacyNoticeText,
  reduceEditorSync,
  resolveRetryAfterUnknownSave,
  selectOthersTodayPosts,
  summarizeApprovals,
  summarizeThemeProgress,
} from '../src/group/groupLogic.ts';
import {
  createEmptyPageDecorationSnapshot,
  createPageDecorationSnapshot,
} from '../src/stickers/stickerSchema.ts';

const token = 'a1b2c3d4'.repeat(8);
const userA = '11111111-1111-4111-8111-111111111111';
const userB = '22222222-2222-4222-8222-222222222222';
const userC = '33333333-3333-4333-8333-333333333333';
const userD = '44444444-4444-4444-8444-444444444444';
const decoration = createEmptyPageDecorationSnapshot();

const members = [
  { displayName: 'みのり', memberId: userA },
  { displayName: 'かい', memberId: userB },
  { displayName: 'ゆう', memberId: userC },
  { displayName: 'そら', memberId: userD },
];

function post(authorId, kind, localDate, id = `${authorId}-${kind}-${localDate}`) {
  return { authorId, createdAt: '2026-10-10T00:00:00Z', groupId: userA, id, kind, localDate, objectPath: id };
}

test('buildInviteUrl joins origin, path, and token', () => {
  assert.equal(
    buildInviteUrl('https://example.test', '/app/', token),
    `https://example.test/app/?invite=${token}&openExternalBrowser=1`,
  );
  assert.equal(parseInviteToken(new URL(buildInviteUrl('https://example.test', '/app/', token)).search), token);
});

test('parseInviteToken accepts only 64 lowercase hex characters', () => {
  assert.equal(parseInviteToken(`?invite=${token}`), token);
  assert.equal(parseInviteToken(`invite=${token}&x=1`), token);
  assert.equal(parseInviteToken(`?x=1&invite=${token}`), token);
  assert.equal(parseInviteToken(''), undefined);
  assert.equal(parseInviteToken('?other=1'), undefined);
  assert.equal(parseInviteToken(`?invite=${token.slice(1)}`), undefined);
  assert.equal(parseInviteToken(`?invite=${token}0`), undefined);
  assert.equal(parseInviteToken(`?invite=${token.toUpperCase()}`), undefined);
  assert.equal(parseInviteToken(`?invite=${'g'.repeat(64)}`), undefined);
  assert.equal(parseInviteToken(`?invite=${token.slice(0, 63)}-`), undefined);
  assert.equal(parseInviteToken(`?invite=${token}%20`), undefined);
  assert.equal(parseInviteToken('?invite='), undefined);
});

test('errorMessage explains a used invite exactly and never echoes codes', () => {
  assert.equal(
    errorMessage('NOT_FOUND', 'join'),
    'この招待リンクは使えません。期限切れか、すでに使われています。招待してくれた人に新しいリンクを頼んでください。',
  );
  assert.equal(
    errorMessage('UNKNOWN', 'post'),
    '投稿できませんでした。写真は保存されていません。もう一度ためしてください。',
  );

  const codes = ['NOT_FOUND', 'INVALID_INPUT', 'LIMIT_REACHED', 'NETWORK', 'NOT_CONFIGURED', 'UNKNOWN'];
  const contexts = ['load', 'join', 'create-group', 'post', 'zine', 'save', 'approve', 'invite', 'avatar'];
  for (const code of codes) {
    for (const context of contexts) {
      const message = errorMessage(code, context);
      assert.ok(message.length > 0);
      assert.doesNotMatch(message, /NOT_FOUND|INVALID_INPUT|LIMIT_REACHED|NETWORK|NOT_CONFIGURED|UNKNOWN/);
      assert.match(message, /[。]$/);
    }
  }
  assert.match(errorMessage('LIMIT_REACHED', 'post'), /10枚/);
  assert.match(errorMessage('NETWORK', 'save'), /保存されていません/);
  assert.equal(
    errorMessage('UNKNOWN', 'avatar'),
    'アイコンを変えられませんでした。もう一度ためしてください。',
  );
  assert.doesNotMatch(errorMessage('LIMIT_REACHED', 'avatar'), /10枚/);
});

test('memberAvatarPaths lists each icon path once and avatarUriOf waits for the signed URL', () => {
  const members = [
    { memberId: userA, displayName: 'A', avatarPath: 'g/a.jpg' },
    { memberId: userB, displayName: 'B' },
    { memberId: userC, displayName: 'C', avatarPath: 'g/a.jpg' },
    { memberId: userD, displayName: 'D', avatarPath: 'g/d.jpg' },
  ];
  assert.deepEqual(memberAvatarPaths(members), ['g/a.jpg', 'g/d.jpg']);
  assert.deepEqual(memberAvatarPaths([]), []);

  const urls = { 'g/a.jpg': 'https://signed/a' };
  assert.equal(avatarUriOf(members[0], urls), 'https://signed/a');
  assert.equal(avatarUriOf(members[1], urls), undefined);
  assert.equal(avatarUriOf(members[3], urls), undefined);
  assert.equal(avatarUriOf(undefined, urls), undefined);
});

test('summarizeThemeProgress counts Members who posted a Theme today without naming anyone', () => {
  const posts = [
    post(userA, 'theme', '2026-10-10'),
    post(userA, 'other', '2026-10-10'),
    post(userB, 'theme', '2026-10-10'),
    post(userC, 'theme', '2026-10-09'),
    post(userD, 'other', '2026-10-10'),
    post('99999999-9999-4999-8999-999999999999', 'theme', '2026-10-10'),
  ];
  const summary = summarizeThemeProgress(posts, members, '2026-10-10');

  assert.equal(summary.postedCount, 2);
  assert.equal(summary.memberCount, 4);
  assert.equal(summary.label, '4人中2人が今日のTheme Postを投稿');
  for (const member of members) {
    assert.ok(!summary.label.includes(member.displayName));
  }
  assert.equal(
    summarizeThemeProgress([], members, '2026-10-10').label,
    '4人中0人が今日のTheme Postを投稿',
  );
  assert.equal(summarizeThemeProgress([], [], '2026-10-10').memberCount, 0);
});

test('selectOthersTodayPosts keeps only other Members posts from today, newest first', () => {
  const at = (authorId, localDate, createdAt, id) => ({ ...post(authorId, 'theme', localDate, id), createdAt });
  const posts = [
    at(userA, '2026-10-10', '2026-10-10T09:00:00Z', 'mine'),
    at(userB, '2026-10-10', '2026-10-10T08:00:00Z', 'older'),
    at(userC, '2026-10-10', '2026-10-10T10:30:00Z', 'newest'),
    at(userB, '2026-10-09', '2026-10-09T23:00:00Z', 'yesterday'),
    at(userD, '2026-10-10', '2026-10-10T09:30:00+00:00', 'middle'),
  ];
  const input = [...posts];

  assert.deepEqual(
    selectOthersTodayPosts(posts, '2026-10-10', userA).map((item) => item.id),
    ['newest', 'middle', 'older'],
  );
  // The input list is not reordered.
  assert.deepEqual(posts, input);
  // The viewer is the only author filtered out; another viewer sees the first post.
  assert.deepEqual(
    selectOthersTodayPosts(posts, '2026-10-10', userB).map((item) => item.id),
    ['newest', 'middle', 'mine'],
  );
  assert.deepEqual(selectOthersTodayPosts(posts, '2026-10-11', userA), []);
  assert.deepEqual(selectOthersTodayPosts([], '2026-10-10', userA), []);
  assert.deepEqual(
    selectOthersTodayPosts([at(userA, '2026-10-10', '2026-10-10T09:00:00Z', 'only')], '2026-10-10', userA),
    [],
  );
});

test('summarizeApprovals counts only approvals at the current revision', () => {
  const approvals = [
    { memberId: userA, zineRevision: 3 },
    { memberId: userB, zineRevision: 2 },
    { memberId: userC, zineRevision: 3 },
    { memberId: '99999999-9999-4999-8999-999999999999', zineRevision: 3 },
  ];

  assert.deepEqual(summarizeApprovals(approvals, members, 3), {
    approved: 2,
    approvedNames: ['みのり', 'ゆう'],
    required: 4,
  });
  assert.deepEqual(summarizeApprovals(approvals, members, 2), {
    approved: 1,
    approvedNames: ['かい'],
    required: 4,
  });
  assert.deepEqual(summarizeApprovals(approvals, members, 9), {
    approved: 0,
    approvedNames: [],
    required: 4,
  });
  assert.deepEqual(summarizeApprovals([], members, 1), {
    approved: 0,
    approvedNames: [],
    required: 4,
  });
});

test('defaultZineTitle uses the month and day', () => {
  assert.equal(defaultZineTitle('2026-10-10'), '10月10日のZINE');
  assert.equal(defaultZineTitle('2026-01-05'), '1月5日のZINE');
  assert.equal(defaultZineTitle('not-a-date'), 'ZINE');
});

function lock(overrides = {}) {
  return {
    acquired: true,
    decoration,
    revision: 4,
    zineStatus: 'editing',
    ...overrides,
  };
}

function run(events, start = initialEditorSyncState) {
  return events.reduce(reduceEditorSync, start);
}

const editable = run([{ result: lock(), type: 'lock-result' }]);

test('a first lock becomes editable at the returned revision', () => {
  assert.deepEqual(editable, { dirty: false, mode: 'editable', revision: 4, saving: false });
  assert.equal(canEditPage(editable), true);
  assert.equal(canEditPage(initialEditorSyncState), false);
});

test('a lock held by someone else, or a completed ZINE, is read-only', () => {
  const other = run([{ result: lock({ acquired: false, revision: 7 }), type: 'lock-result' }]);
  assert.equal(other.mode, 'read-only');
  assert.equal(other.reason, 'locked-by-other');
  assert.equal(other.revision, 7);
  assert.equal(canEditPage(other), false);

  const done = run([
    { result: lock({ acquired: false, zineStatus: 'completed' }), type: 'lock-result' },
  ]);
  assert.equal(done.mode, 'read-only');
  assert.equal(done.reason, 'completed');
});

test('retrying after locked-by-other can become editable', () => {
  const other = run([{ result: lock({ acquired: false }), type: 'lock-result' }]);
  const retried = run([{ result: lock({ revision: 5 }), type: 'lock-result' }], other);
  assert.equal(retried.mode, 'editable');
  assert.equal(retried.revision, 5);
  assert.equal(retried.reason, undefined);
});

test('local changes only mark dirty while editable', () => {
  assert.equal(run([{ type: 'local-change' }]).dirty, false);
  const readOnly = run([{ result: lock({ acquired: false }), type: 'lock-result' }]);
  assert.equal(reduceEditorSync(readOnly, { type: 'local-change' }), readOnly);
  assert.equal(reduceEditorSync(editable, { type: 'local-change' }).dirty, true);
});

test('a successful save updates the revision and clears dirty', () => {
  const state = run(
    [
      { type: 'local-change' },
      { type: 'save-started' },
      { result: { revision: 5, saved: true }, type: 'save-result' },
    ],
    editable,
  );
  assert.deepEqual(state, { dirty: false, mode: 'editable', revision: 5, saving: false });
});

test('a change made while saving stays dirty after the save returns', () => {
  const state = run(
    [
      { type: 'local-change' },
      { type: 'save-started' },
      { type: 'local-change' },
      { result: { revision: 5, saved: true }, type: 'save-result' },
    ],
    editable,
  );
  assert.equal(state.dirty, true);
  assert.equal(state.revision, 5);
  assert.equal(state.mode, 'editable');
});

test('save-started needs an editable page and no save already running', () => {
  assert.equal(run([{ type: 'save-started' }]).saving, false);
  const saving = run([{ type: 'save-started' }], editable);
  assert.equal(saving.saving, true);
  assert.equal(reduceEditorSync(saving, { type: 'save-started' }), saving);
});

test('a save result without a save in flight is ignored', () => {
  assert.equal(
    reduceEditorSync(editable, { result: { revision: 9, saved: true }, type: 'save-result' }),
    editable,
  );
});

test('a rejected save goes read-only with the reason and keeps the changes dirty', () => {
  for (const reason of ['lock-lost', 'stale-revision', 'completed']) {
    const state = run(
      [
        { type: 'local-change' },
        { type: 'save-started' },
        { result: { reason, revision: 4, saved: false }, type: 'save-result' },
      ],
      editable,
    );
    assert.equal(state.mode, 'read-only');
    assert.equal(state.reason, reason);
    assert.equal(state.dirty, true);
    assert.equal(state.saving, false);
    assert.equal(state.revision, 4);
  }
});

test('a heartbeat that loses the lock makes the page read-only', () => {
  const state = run(
    [{ type: 'local-change' }, { result: lock({ acquired: false }), type: 'lock-result' }],
    editable,
  );
  assert.equal(state.mode, 'read-only');
  assert.equal(state.reason, 'lock-lost');
  assert.equal(state.dirty, true);

  const completed = run(
    [{ result: lock({ acquired: false, zineStatus: 'completed' }), type: 'lock-result' }],
    editable,
  );
  assert.equal(completed.reason, 'completed');
});

test('a normal heartbeat leaves the state alone, and a newer revision means it went stale', () => {
  assert.equal(reduceEditorSync(editable, { result: lock(), type: 'lock-result' }), editable);
  // A heartbeat that was answered before a save finished must not roll the revision back.
  assert.equal(
    reduceEditorSync(editable, { result: lock({ revision: 3 }), type: 'lock-result' }),
    editable,
  );
  const stale = reduceEditorSync(editable, { result: lock({ revision: 6 }), type: 'lock-result' });
  assert.equal(stale.mode, 'read-only');
  assert.equal(stale.reason, 'stale-revision');
});

test('a failed request is offline and is never reported as saved', () => {
  const offline = run([{ type: 'local-change' }, { type: 'request-failed' }], editable);
  assert.equal(offline.mode, 'read-only');
  assert.equal(offline.reason, 'offline');
  assert.equal(offline.dirty, true);

  const failedSave = run([{ type: 'save-started' }, { type: 'request-failed' }], editable);
  assert.equal(failedSave.reason, 'offline');
  assert.equal(failedSave.dirty, true);
  assert.equal(failedSave.saving, false);

  assert.equal(run([{ type: 'request-failed' }]).reason, 'offline');
});

test('unsaved changes do not silently overwrite a page that moved on', () => {
  const offline = run([{ type: 'local-change' }, { type: 'request-failed' }], editable);
  const same = reduceEditorSync(offline, { result: lock({ revision: 4 }), type: 'lock-result' });
  assert.equal(same.mode, 'editable');
  assert.equal(same.dirty, true);

  const moved = reduceEditorSync(offline, { result: lock({ revision: 5 }), type: 'lock-result' });
  assert.equal(moved.mode, 'read-only');
  assert.equal(moved.reason, 'stale-revision');
  assert.equal(moved.dirty, true);
});

test('a heartbeat answered while our own save is in flight does not make the page stale', () => {
  const saving = run([{ type: 'local-change' }, { type: 'save-started' }], editable);
  const beat = reduceEditorSync(saving, { result: lock({ revision: 5 }), type: 'lock-result' });
  assert.equal(beat.mode, 'editable');
  const done = reduceEditorSync(beat, { result: { revision: 5, saved: true }, type: 'save-result' });
  assert.deepEqual(done, { dirty: false, mode: 'editable', revision: 5, saving: false });
});

test('a recovered save adopts the server revision and lets the next lock make the page editable', () => {
  const offline = run(
    [{ type: 'local-change' }, { type: 'save-started' }, { type: 'request-failed' }],
    editable,
  );
  const recovered = reduceEditorSync(offline, { revision: 5, type: 'save-recovered' });
  assert.equal(recovered.dirty, false);
  assert.equal(recovered.revision, 5);
  const back = reduceEditorSync(recovered, { result: lock({ revision: 5 }), type: 'lock-result' });
  assert.deepEqual(back, { dirty: false, mode: 'editable', revision: 5, saving: false });
});

function strokeLayer(points) {
  return createPageDecorationSnapshot({
    doodleLayer: {
      ...decoration.doodleLayer,
      strokes: [
        {
          createdOrder: 0,
          points: points.map(([x, y], order) => ({ order, x, y })),
          strokeId: 'local-doodle-stroke-abc-0',
        },
      ],
    },
  });
}

test('retry after an unknown save: identical server content means it was already saved', () => {
  const local = strokeLayer([[0.1, 0.2], [0.3, 0.4]]);
  const copy = JSON.parse(JSON.stringify(local));
  assert.deepEqual(
    resolveRetryAfterUnknownSave({ expectedRevision: 4, local, serverDecoration: copy, serverRevision: 5 }),
    { kind: 'already-saved', revision: 5 },
  );
  // Key order does not matter.
  const reordered = {
    doodleLayer: copy.doodleLayer,
    bundledStickerPlacements: copy.bundledStickerPlacements,
  };
  assert.equal(
    resolveRetryAfterUnknownSave({ expectedRevision: 4, local, serverDecoration: reordered, serverRevision: 5 }).kind,
    'already-saved',
  );
});

test('retry after an unknown save: other content at a newer revision is stale, at the same revision unchanged', () => {
  const local = strokeLayer([[0.1, 0.2], [0.3, 0.4]]);
  const other = strokeLayer([[0.5, 0.6]]);
  assert.deepEqual(
    resolveRetryAfterUnknownSave({ expectedRevision: 4, local, serverDecoration: other, serverRevision: 5 }),
    { kind: 'stale' },
  );
  assert.deepEqual(
    resolveRetryAfterUnknownSave({ expectedRevision: 4, local, serverDecoration: decoration, serverRevision: 4 }),
    { kind: 'unchanged' },
  );
});

test('retry after an unknown save: point order is significant', () => {
  const local = strokeLayer([[0.1, 0.2], [0.3, 0.4]]);
  const swapped = strokeLayer([[0.3, 0.4], [0.1, 0.2]]);
  assert.equal(
    resolveRetryAfterUnknownSave({ expectedRevision: 4, local, serverDecoration: swapped, serverRevision: 5 }).kind,
    'stale',
  );
});

test('reset returns to acquiring', () => {
  const lost = run([{ type: 'local-change' }, { type: 'request-failed' }], editable);
  assert.deepEqual(reduceEditorSync(lost, { type: 'reset' }), initialEditorSyncState);
});

test('Group sources stay free of dialogs, debug output, and comparison wording', async () => {
  const names = (await readdir('src/group')).filter((name) => name.endsWith('.tsx'));
  assert.ok(names.length >= 4);
  const sources = await Promise.all(names.map((name) => readFile(`src/group/${name}`, 'utf8')));
  const all = sources.join('\n');

  assert.doesNotMatch(all, /\balert\(|\bconfirm\(/);
  assert.doesNotMatch(all, /console\.log/);
  assert.doesNotMatch(all, /ランキング|いいね|フォロワー/);
  assert.ok(privacyNoticeText.includes('これはデモ版です。'));

  const onboarding = await readFile('src/group/GroupOnboarding.tsx', 'utf8');
  assert.match(onboarding, /privacyNoticeText/);
  const logic = await readFile('src/group/groupLogic.ts', 'utf8');
  assert.ok(
    logic.includes(
      'これはデモ版です。投稿した写真とZINEは、同じグループのメンバーだけが見られます。消してほしい写真があれば、招待してくれた人に伝えてください。',
    ),
  );
  assert.equal(
    privacyNoticeText,
    'これはデモ版です。投稿した写真とZINEは、同じグループのメンバーだけが見られます。消してほしい写真があれば、招待してくれた人に伝えてください。',
  );
});

test('App chooses Group sharing only when the Server is configured', async () => {
  const appSource = await readFile('App.tsx', 'utf8');
  assert.match(appSource, /isGroupApiConfigured\(\)/);
  assert.match(appSource, /Platform\.OS === 'web' \? 'demo' : 'mock'/);
  assert.match(appSource, /appMode === 'solo'/);
});

test('a save the Server refuses as too large keeps the page editable and unsaved', () => {
  const editable = { dirty: false, mode: 'editable', revision: 3, saving: true };
  assert.deepEqual(reduceEditorSync(editable, { type: 'save-rejected' }), {
    dirty: true,
    mode: 'editable',
    revision: 3,
    saving: false,
  });
  const idle = { ...editable, saving: false };
  assert.equal(reduceEditorSync(idle, { type: 'save-rejected' }), idle);
});

test('time left in the Group day follows the Group timezone, not the device', async () => {
  const { formatTimeLeftToday, msLeftInGroupDay } = await import('../src/group/groupLogic.ts');
  // 2026-10-10T12:30:00Z is 21:30 in Tokyo and 08:30 in New York.
  const now = Date.UTC(2026, 9, 10, 12, 30, 0);
  assert.equal(msLeftInGroupDay(now, 'Asia/Tokyo'), 2.5 * 3_600_000);
  assert.equal(msLeftInGroupDay(now, 'America/New_York'), 15.5 * 3_600_000);
  assert.equal(msLeftInGroupDay(now, 'Not/AZone'), undefined);
  assert.equal(msLeftInGroupDay(Number.NaN, 'Asia/Tokyo'), undefined);
  assert.equal(formatTimeLeftToday(2.5 * 3_600_000), '今日はあと2時間');
  assert.equal(formatTimeLeftToday(59 * 60_000 + 59_000), '今日はあと59分');
  assert.equal(formatTimeLeftToday(30_000), 'まもなく日付が変わります');
  assert.equal(formatTimeLeftToday(undefined), undefined);
  assert.equal(formatTimeLeftToday(-1), undefined);
});

test('approval rows list every current Member once, approved first, for the shown revision only', async () => {
  const { approvalRows } = await import('../src/group/groupLogic.ts');
  const members = [
    { displayName: 'あ', memberId: 'a' },
    { displayName: 'い', memberId: 'b' },
    { displayName: 'う', memberId: 'c' },
  ];
  const approvals = [
    { memberId: 'c', zineRevision: 4 },
    { memberId: 'a', zineRevision: 3 },
    { memberId: 'gone', zineRevision: 4 },
  ];
  assert.deepEqual(
    approvalRows(approvals, members, 4).map((row) => [row.member.memberId, row.approved]),
    [['c', true], ['a', false], ['b', false]],
  );
  assert.deepEqual(approvalRows([], [], 1), []);
});
