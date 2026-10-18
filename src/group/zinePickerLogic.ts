// Choosing photos for a ZINE, on the screen that adds them. Pure helpers.

// How many more photos fit in a ZINE that already has some Pages.
export function roomInZine(pageCount: number, maxPages: number): number {
  return Math.max(0, maxPages - pageCount);
}

// Tapping a photo chooses it (at the end, so the order is the tapping order)
// or lets it go. Once the room is used up, more taps choose nothing.
export function toggleChoice(
  chosen: readonly string[],
  postId: string,
  room: number,
): string[] {
  if (chosen.includes(postId)) return chosen.filter((id) => id !== postId);
  return chosen.length >= room ? [...chosen] : [...chosen, postId];
}
