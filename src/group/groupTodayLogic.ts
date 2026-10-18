import type { GroupMember, GroupPost } from './groupApiMapping.ts';
import { themeForSlot, themeSlotLabel, themeSlots, type ThemeSlot } from './groupThemes.ts';

// Pure helpers of the Today page. Nothing here ranks, counts per person, or
// names who has not posted: the only number is the group-level progress line.

export const captionMaxLength = 80;

// The slot a post answers. Other posts answer none. A Theme post from before
// slots existed has no themeSlot and belongs to the morning Theme.
export function slotOfPost(post: Pick<GroupPost, 'kind' | 'themeSlot'>): ThemeSlot | undefined {
  if (post.kind !== 'theme') return undefined;
  return post.themeSlot ?? 1;
}

function postTime(post: Pick<GroupPost, 'createdAt'>) {
  const value = Date.parse(post.createdAt);
  return Number.isFinite(value) ? value : undefined;
}

// Newest first; ties and unreadable times fall back to text order so the list
// does not jump around between reloads.
export function sortNewestFirst<T extends Pick<GroupPost, 'createdAt' | 'id'>>(
  posts: readonly T[],
): T[] {
  return [...posts].sort((left, right) => {
    const leftTime = postTime(left);
    const rightTime = postTime(right);
    if (leftTime !== undefined && rightTime !== undefined && leftTime !== rightTime) {
      return rightTime - leftTime;
    }
    const byText = right.createdAt.localeCompare(left.createdAt);
    return byText !== 0 ? byText : right.id.localeCompare(left.id);
  });
}

// The feed of today: every post of the day, the viewer's own and the other
// Members' together, newest first. Order is by time only.
export function todayFeed<T extends Pick<GroupPost, 'createdAt' | 'id' | 'localDate'>>(
  posts: readonly T[],
  today: string,
): T[] {
  return sortNewestFirst(posts.filter((post) => post.localDate === today));
}

// The Feed: every post the viewer can see, from all of their Groups and every
// day and slot, newest first. Order is by time only. A post id seen twice (it
// cannot be, but a list read twice could) is shown once.
export function feedOf<T extends Pick<GroupPost, 'createdAt' | 'id'>>(posts: readonly T[]): T[] {
  const seen = new Set<string>();
  return sortNewestFirst(posts).filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
}

// One photo in the Feed. The same photo posted to several Groups is one entry
// with a copy per post; the first copy posted is its face.
export type FeedEntry<T> = { copies: T[]; post: T };

// Folds a newest-first Feed so that posts of the same photo by the same
// author are shown once. fingerprintOf gives the same value for the same
// bytes; a post without one is never folded.
export function mergeSamePhotos<T extends Pick<GroupPost, 'authorId' | 'createdAt' | 'id'>>(
  feed: readonly T[],
  fingerprintOf: (post: T) => string | undefined,
): FeedEntry<T>[] {
  const byPhoto = new Map<string, FeedEntry<T>>();
  const entries: FeedEntry<T>[] = [];
  // Oldest first, so each entry's face is its first copy.
  for (const post of [...feed].reverse()) {
    const fingerprint = fingerprintOf(post);
    const key = fingerprint === undefined ? undefined : `${post.authorId}|${fingerprint}`;
    const found = key === undefined ? undefined : byPhoto.get(key);
    if (found) {
      found.copies.push(post);
      continue;
    }
    const entry = { copies: [post], post };
    if (key !== undefined) byPhoto.set(key, entry);
    entries.push(entry);
  }
  return entries.reverse();
}

// A date line goes above the first post of each day in the Feed.
export function startsNewDay<T extends Pick<GroupPost, 'localDate'>>(
  feed: readonly T[],
  index: number,
): boolean {
  return index === 0 || feed[index - 1]?.localDate !== feed[index]?.localDate;
}

export type DayOfPosts<T> = { date: string; posts: T[] };

// The Group page: today's posts open, every earlier day folded under its date.
// Days newest first; posts in a day oldest first, as they were taken.
export function splitByToday<T extends Pick<GroupPost, 'createdAt' | 'id' | 'localDate'>>(
  posts: readonly T[],
  today: string,
): { earlier: DayOfPosts<T>[]; today: T[] } {
  const byDate = new Map<string, T[]>();
  for (const post of sortNewestFirst(posts).reverse()) {
    const list = byDate.get(post.localDate);
    if (list) list.push(post);
    else byDate.set(post.localDate, [post]);
  }
  const earlier = [...byDate.entries()]
    .filter(([date]) => date !== today)
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, list]) => ({ date, posts: list }));
  return { earlier, today: byDate.get(today) ?? [] };
}

// "14:05" in the Group's timezone; empty when the time or the zone is unreadable.
export function formatPostTime(createdAt: string, timezone: string): string {
  const value = Date.parse(createdAt);
  if (!Number.isFinite(value)) return '';
  try {
    return new Intl.DateTimeFormat('ja-JP', {
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      timeZone: timezone,
    }).format(new Date(value));
  } catch {
    return '';
  }
}

// Which slots of today the Member has answered with a Theme post.
export function answeredSlotsOf(
  posts: readonly GroupPost[],
  today: string,
  memberId: string,
): ThemeSlot[] {
  const answered = new Set<ThemeSlot>();
  for (const post of posts) {
    if (post.authorId !== memberId || post.localDate !== today) continue;
    const slot = slotOfPost(post);
    if (slot !== undefined) answered.add(slot);
  }
  return themeSlots.filter((slot) => answered.has(slot));
}

export function hasAnsweredSlot(
  posts: readonly GroupPost[],
  today: string,
  memberId: string,
  slot: ThemeSlot,
): boolean {
  return answeredSlotsOf(posts, today, memberId).includes(slot);
}

export type SlotStripItem = {
  answered: boolean;
  current: boolean;
  label: string;
  slot: ThemeSlot;
};

// The three segments of the strip under the header. They are indicators only.
export function buildSlotStrip(
  posts: readonly GroupPost[],
  today: string,
  memberId: string,
  currentSlot: ThemeSlot,
): SlotStripItem[] {
  const answered = answeredSlotsOf(posts, today, memberId);
  return themeSlots.map((slot) => ({
    answered: answered.includes(slot),
    current: slot === currentSlot,
    label: themeSlotLabel(slot),
    slot,
  }));
}

// Group-level only: how many Members have answered this slot's Theme today.
export function summarizeSlotProgress(
  posts: readonly GroupPost[],
  members: readonly GroupMember[],
  today: string,
  slot: ThemeSlot,
): { label: string; memberCount: number; postedCount: number; ratio: number } {
  const memberIds = new Set(members.map((member) => member.memberId));
  const posted = new Set<string>();
  for (const post of posts) {
    if (
      post.localDate === today &&
      slotOfPost(post) === slot &&
      memberIds.has(post.authorId)
    ) {
      posted.add(post.authorId);
    }
  }
  const memberCount = memberIds.size;
  return {
    label:
      memberCount === 0
        ? 'このテーマの投稿はまだありません'
        : `${memberCount}人中${posted.size}人がこのテーマに投稿`,
    memberCount,
    postedCount: posted.size,
    ratio: memberCount > 0 ? posted.size / memberCount : 0,
  };
}

// "朝・おひるのいろ" for a Theme post, "Other" for the rest. The Theme is the
// one of the post's own day, not necessarily of the current slot.
export function postKindLabel(post: GroupPost): string {
  const slot = slotOfPost(post);
  if (slot === undefined) return 'Other';
  return `${themeSlotLabel(slot)}・${themeForSlot(post.localDate, slot).title}`;
}

// The sentence in the preview that says which kind the post will be.
export function describeNextPost(slot: ThemeSlot, themeTitle: string, answered: boolean): string {
  return answered
    ? 'このテーマには投稿済みなので、Otherとして追加されます。'
    : `${themeSlotLabel(slot)}のテーマ「${themeTitle}」への投稿になります。`;
}

// An empty or blank caption is no caption; otherwise the trimmed text, cut to
// the allowed length by characters rather than by UTF-16 units.
export function captionForUpload(text: string): string | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  return Array.from(trimmed).slice(0, captionMaxLength).join('');
}

export type PosterTitleSize = 'hero' | 'heroMedium' | 'heroSmall' | 'largeTitle';

// The Theme is set large like a poster title; longer Themes step down so the
// whole word always fits on screen.
export function posterTitleSize(title: string): PosterTitleSize {
  const length = Array.from(title).length;
  if (length <= 4) return 'hero';
  if (length <= 6) return 'heroMedium';
  if (length <= 10) return 'heroSmall';
  return 'largeTitle';
}
