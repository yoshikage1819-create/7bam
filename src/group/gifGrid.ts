// The Group page lays everyone's GIFs on a grid, newest first, with a date
// card where the day changes. Each weekday has its own colour.

export const weekdayCardColors = Object.freeze([
  { background: '#ff4438', text: '#ffffff' }, // Sunday
  { background: '#ff8a1f', text: '#ffffff' },
  { background: '#ffd21f', text: '#111111' },
  { background: '#22b866', text: '#ffffff' },
  { background: '#2d7ff9', text: '#ffffff' },
  { background: '#5a46f0', text: '#ffffff' },
  { background: '#b356f5', text: '#ffffff' }, // Saturday
]);

const weekdayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export type DateCard = {
  background: string;
  // 12.15
  day: string;
  text: string;
  // TUE
  weekday: string;
  year: string;
};

// localDate is YYYY-MM-DD, the Group's own calendar day.
export function dateCardOf(localDate: string): DateCard {
  const [year, month, day] = localDate.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const colors = weekdayCardColors[weekday];
  return {
    background: colors.background,
    day: `${month}.${String(day).padStart(2, '0')}`,
    text: colors.text,
    weekday: weekdayNames[weekday],
    year: String(year),
  };
}

export type GridItem<T> =
  | { card: DateCard; key: string; kind: 'date' }
  | { key: string; kind: 'post'; post: T };

// posts are newest first.
export function gridItemsOf<T extends { id: string; localDate: string }>(posts: readonly T[]): GridItem<T>[] {
  const items: GridItem<T>[] = [];
  posts.forEach((post, index) => {
    if (index === 0 || posts[index - 1].localDate !== post.localDate) {
      items.push({ card: dateCardOf(post.localDate), key: `date-${post.localDate}`, kind: 'date' });
    }
    items.push({ key: post.id, kind: 'post', post });
  });
  return items;
}
