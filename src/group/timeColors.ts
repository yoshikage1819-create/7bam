// A colour for the time a post was made, for the soft shadow behind the
// Feed's hero: night navy, dawn violet, morning peach, noon sky, afternoon
// amber, sunset pink, evening violet. Colours blend between these hours.

type Rgb = readonly [number, number, number];

const stops: readonly (readonly [number, Rgb])[] = [
  [0, [40, 44, 120]],
  [5, [120, 90, 200]],
  [7, [255, 186, 120]],
  [12, [110, 180, 255]],
  [16, [255, 172, 80]],
  [18, [255, 92, 122]],
  [20, [84, 62, 172]],
  [24, [40, 44, 120]],
];

// hours: 0 to 24, minutes as a fraction.
export function timeColor(hours: number): Rgb {
  const h = ((hours % 24) + 24) % 24;
  for (let index = 1; index < stops.length; index += 1) {
    const [toHour, to] = stops[index];
    if (h <= toHour) {
      const [fromHour, from] = stops[index - 1];
      const t = (h - fromHour) / (toHour - fromHour);
      return [0, 1, 2].map((channel) => Math.round(from[channel] + (to[channel] - from[channel]) * t)) as unknown as Rgb;
    }
  }
  return stops[0][1];
}

// The shadow behind a post made at createdAt, in the viewer's own clock.
export function timeShadow(createdAt: string) {
  const date = new Date(createdAt);
  const hours = Number.isNaN(date.getTime()) ? 12 : date.getHours() + date.getMinutes() / 60;
  const [r, g, b] = timeColor(hours);
  return `0 34px 70px -10px rgba(${r}, ${g}, ${b}, 0.75), 0 0 90px 14px rgba(${r}, ${g}, ${b}, 0.45)`;
}
