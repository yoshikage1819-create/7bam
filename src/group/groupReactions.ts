// The fixed set of reactions. It must match the CHECK on public.post_reactions
// and set_post_reaction in the migrations.
export const reactionEmojis = ['\u2764\uFE0F', '\u{1F602}', '\u{1F62E}', '\u{1F44F}', '\u{1F525}', '\u{1F979}'] as const;
export type ReactionEmoji = (typeof reactionEmojis)[number];

export function isReactionEmoji(value: unknown): value is ReactionEmoji {
  return typeof value === 'string' && reactionEmojis.some((emoji) => emoji === value);
}

// Spoken names, for screen readers.
export const reactionNames: Readonly<Record<ReactionEmoji, string>> = {
  '\u2764\uFE0F': 'ハート',
  '\u{1F602}': 'わらい',
  '\u{1F62E}': 'おどろき',
  '\u{1F44F}': 'はくしゅ',
  '\u{1F525}': 'ほのお',
  '\u{1F979}': 'じーん',
};

export type PostReaction = { emoji: ReactionEmoji; memberId: string; postId: string };

// Reactions of one post, in the order the Members appear in the Group. Who
// reacted with what is shown; nothing is counted or ranked.
export function reactionsOfPost<M extends { memberId: string }>(
  reactions: readonly PostReaction[],
  members: readonly M[],
  postId: string,
): { emoji: ReactionEmoji; member: M }[] {
  const byMember = new Map(
    reactions.filter((reaction) => reaction.postId === postId).map((reaction) => [reaction.memberId, reaction.emoji]),
  );
  return members.flatMap((member) => {
    const emoji = byMember.get(member.memberId);
    return emoji ? [{ emoji, member }] : [];
  });
}

export function ownReactionOf(
  reactions: readonly PostReaction[],
  postId: string,
  memberId: string,
): ReactionEmoji | undefined {
  return reactions.find((reaction) => reaction.postId === postId && reaction.memberId === memberId)?.emoji;
}
