// Pure helpers for the in-app notifications. No React, no clock: the caller
// passes "now" in, so every function here can be tested with fixed times.
import { themeForSlot, themeSlotLabel, type ThemeSlot } from './groupThemes.ts';

export type NotificationKind =
  | 'post'
  | 'zine_created'
  | 'zine_completed'
  | 'member_joined'
  | 'reaction'
  | 'theme';

export type NotificationSentenceInput = {
  actorName?: string;
  kind: NotificationKind;
  themeDate?: string;
  themeSlot?: ThemeSlot;
  zineTitle?: string;
};

function present(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

// One plain sentence saying what happened. It never counts, compares or
// names who has not posted.
export function notificationSentence(input: NotificationSentenceInput): string {
  const actor = present(input.actorName, 'メンバー');
  const zine = present(input.zineTitle, 'ZINE');
  switch (input.kind) {
    case 'post':
      return `${actor}さんが写真を投稿しました`;
    case 'zine_created':
      return `${actor}さんがZINE「${zine}」を作りはじめました`;
    case 'zine_completed':
      return `ZINE「${zine}」が完成しました`;
    case 'member_joined':
      return `${actor}さんがグループに参加しました`;
    case 'reaction':
      return `${actor}さんがあなたの写真にリアクションしました`;
    case 'theme':
      // Same words as the push (private.theme_title on the Server).
      return input.themeDate && input.themeSlot
        ? `${themeSlotLabel(input.themeSlot)}のテーマ「${themeForSlot(input.themeDate, input.themeSlot).title}」がはじまりました`
        : 'テーマが変わりました';
  }
}

const minuteMs = 60_000;
const hourMs = 60 * minuteMs;
const dayMs = 24 * hourMs;

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

// 「たった今」「5分前」「3時間前」「きのう」「10月12日」. Days are the viewer's
// local days. A timestamp in the future (clock skew) reads 「たった今」.
export function formatRelativeTime(createdAt: string, nowMs: number): string {
  const createdMs = Date.parse(createdAt);
  if (Number.isNaN(createdMs)) return '';
  const age = nowMs - createdMs;
  if (age < minuteMs) return 'たった今';
  if (age < hourMs) return `${Math.floor(age / minuteMs)}分前`;
  if (age < dayMs) return `${Math.floor(age / hourMs)}時間前`;

  const created = new Date(createdMs);
  const now = new Date(nowMs);
  const daysApart = Math.round((startOfLocalDay(now) - startOfLocalDay(created)) / dayMs);
  if (daysApart === 1) return 'きのう';
  const monthDay = `${created.getMonth() + 1}月${created.getDate()}日`;
  return created.getFullYear() === now.getFullYear()
    ? monthDay
    : `${created.getFullYear()}年${monthDay}`;
}
