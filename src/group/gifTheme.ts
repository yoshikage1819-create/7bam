// The look of the GIF screens (Camera, Feed, Group): plain and quiet, so the
// GIFs are the only colour. Light grey ground, black type, Inter for Latin
// letters with the phone's own Japanese Gothic.

export const gifTheme = Object.freeze({
  background: '#ececea',
  cameraBackground: '#0d0d0d',
  ink: '#111111',
  line: 'rgba(17, 17, 17, 0.13)',
  muted: '#8a8a86',
  paper: '#ffffff',
  font: "Inter, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic UI', system-ui, sans-serif",
});

// 12.15 21:05, in the viewer's own clock.
export function shortWhen(createdAt: string) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getMonth() + 1}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
