import { themeForLocalDate } from '../demo/demoState.ts';

// A Group day has three Themes: morning, daytime, evening. The Server decides
// which slot a post belongs to; this file only supplies the words.
export type ThemeSlot = 1 | 2 | 3;
export type GroupTheme = { description: string; title: string };

export const themeSlots: readonly ThemeSlot[] = [1, 2, 3];

// Local hours at which a slot starts, in the Group's timezone. Must match
// private.theme_slot_at in the migrations.
export const themeSlotStartHours: Readonly<Record<ThemeSlot, number>> = { 1: 0, 2: 11, 3: 17 };

const slotLabels: Readonly<Record<ThemeSlot, string>> = { 1: '朝', 2: '昼', 3: '夜' };
const slotWindows: Readonly<Record<ThemeSlot, string>> = {
  1: '11時まで',
  2: '11時〜17時',
  3: '17時から',
};

export function themeSlotLabel(slot: ThemeSlot) {
  return slotLabels[slot];
}

export function themeSlotWindow(slot: ThemeSlot) {
  return slotWindows[slot];
}

export function isThemeSlot(value: unknown): value is ThemeSlot {
  return value === 1 || value === 2 || value === 3;
}

const daytimeThemes: readonly GroupTheme[] = [
  { title: 'おひるのいろ', description: 'お昼に目に入った色を一枚。' },
  { title: 'ひなた', description: '日のあたっている場所を一枚。' },
  { title: 'たべもの', description: '今日食べるもの、食べたものを一枚。' },
  { title: 'ちいさな発見', description: 'いつもの場所で、はじめて気づいたものを一枚。' },
  { title: 'まっすぐな線', description: 'まっすぐな線を見つけて一枚。' },
  { title: 'みどり', description: '今日みつけた緑を一枚。' },
  { title: 'つくえの上', description: 'いま机の上にあるものを一枚。' },
  { title: 'そらの様子', description: 'いまの空を一枚。' },
  { title: '手もと', description: 'いま手にしているものを一枚。' },
  { title: 'かたちの似たもの', description: '似たかたちが並んでいるところを一枚。' },
  { title: 'あるいた道', description: '今日歩いた道を一枚。' },
  { title: 'さんかく', description: '三角のものを見つけて一枚。' },
  { title: 'ガラスごし', description: 'ガラスごしに見えたものを一枚。' },
  { title: 'にぎやかなところ', description: '人やものが集まっているところを一枚。' },
];

const eveningThemes: readonly GroupTheme[] = [
  { title: 'あかり', description: '夜に灯っているあかりを一枚。' },
  { title: '今日のおわり', description: '今日の終わりに見ているものを一枚。' },
  { title: 'ばんごはん', description: '夜のごはんや飲みものを一枚。' },
  { title: 'くらいところ', description: '暗がりの中にあるものを一枚。' },
  { title: 'かえってきた場所', description: '帰ってきて最初に目に入ったものを一枚。' },
  { title: 'よるの色', description: '夜になって見えた色を一枚。' },
  { title: 'ねるまえ', description: '眠るまえのひとときを一枚。' },
  { title: 'うつりこみ', description: '窓や画面に映りこんだものを一枚。' },
  { title: '今日つかったもの', description: '今日いちばん使ったものを一枚。' },
  { title: 'しまうまえ', description: '片づけるまえのものを一枚。' },
  { title: 'ひかりと影', description: '夜のあかりが作る影を一枚。' },
  { title: 'あたたかいもの', description: 'あたたかさを感じるものを一枚。' },
  { title: 'そとの音', description: '音が聞こえてきた方を一枚。' },
  { title: 'あしたの準備', description: '明日のために用意したものを一枚。' },
];

function dayNumber(localDate: string) {
  const value = Math.floor(Date.parse(`${localDate}T00:00:00Z`) / 86_400_000);
  return Number.isFinite(value) ? value : 0;
}

function pick(list: readonly GroupTheme[], localDate: string) {
  const index = ((dayNumber(localDate) % list.length) + list.length) % list.length;
  return list[index];
}

// The morning Theme is the Theme the day already had before slots existed, so
// older posts keep the words they were made for.
export function themeForSlot(localDate: string, slot: ThemeSlot): GroupTheme {
  if (slot === 2) return pick(daytimeThemes, localDate);
  if (slot === 3) return pick(eveningThemes, localDate);
  const morning = themeForLocalDate(localDate);
  return { description: morning.description, title: morning.title };
}

// Milliseconds until the current slot ends in the Group's timezone, for
// display only.
export function msLeftInThemeSlot(nowMs: number, timezone: string): number | undefined {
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
    const hour = read('hour');
    const elapsed = (hour * 60 + read('minute')) * 60 + read('second');
    if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= 86_400) return undefined;
    const endHour = hour < themeSlotStartHours[2] ? themeSlotStartHours[2] : hour < themeSlotStartHours[3] ? themeSlotStartHours[3] : 24;
    return (endHour * 3600 - elapsed) * 1000 - (((nowMs % 1000) + 1000) % 1000);
  } catch {
    return undefined;
  }
}

// "このテーマはあと2時間" / "あと35分" / "まもなく次のテーマに変わります".
export function formatSlotTimeLeft(msLeft: number | undefined): string | undefined {
  if (msLeft === undefined || !Number.isFinite(msLeft) || msLeft < 0) return undefined;
  const minutes = Math.floor(msLeft / 60_000);
  if (minutes < 1) return 'まもなく次のテーマに変わります';
  if (minutes < 60) return `このテーマはあと${minutes}分`;
  return `このテーマはあと${Math.floor(minutes / 60)}時間`;
}
