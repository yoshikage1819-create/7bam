// Where each post sits in the spiral Feed. Posts lie on an outward spiral in
// a flat plane: the one in the middle (the hero) is large, and the further
// out a post is, the smaller, fainter, blurrier and darker it gets. Posts
// already passed slip behind the hero and fade at once.
//
// position: the scroll position in posts (2.3 = between the 3rd and 4th).
// The numbers are the 2026-12-16 prototype's.

export const spiral = Object.freeze({
  // Angle step between posts, and depth step.
  angleStep: 1.05,
  depthStep: 0.05,
  // Centre height of the spiral, as a share of the screen height.
  centerY: 0.46,
  radius: 0.46,
  radiusX: 1.15,
  radiusY: 1.25,
  size: 0.5,
  // Posts this far out are still shown (faded): kept short so few load.
  visible: 12,
  // From here out, posts are blurred, more the further out.
  blurStart: 1.5,
  // The hero is this many times the size of the posts around it.
  heroScale: 3,
  // Posts that play their GIF: the hero and the next ones. Others show a still.
  live: 5,
  // How much of the remaining distance a glide keeps each frame.
  friction: 0.965 - 0.12,
});

export type TileLayout = {
  blur: number;
  dim: number;
  // The hero's caption is shown when the Feed rests on it.
  hero: boolean;
  live: boolean;
  opacity: number;
  size: number;
  // Small lean while scrolling fast, in degrees.
  tilt: number;
  x: number;
  y: number;
  zIndex: number;
};

// speed: 0 at rest to 1 at full speed; lean: the scroll delta of this frame.
export function tileLayout(
  index: number,
  position: number,
  width: number,
  height: number,
  speed = 0,
  lean = 0,
): TileLayout {
  const base = Math.min(width, height) * 0.4;
  const u = index - position;
  const heroShare = Math.max(0, 1 - Math.abs(u) * 1.6);
  const ahead = Math.max(0, u);
  const angle = Math.PI / 2 + u * (spiral.angleStep - speed * 0.08);
  const depth = u < 0 ? Math.max(-0.75, u * 0.35) : u * spiral.depthStep * (1 + speed);
  const perspective = 1 / (1 + depth);
  const radius = base * spiral.radius * Math.pow(ahead, 0.62);
  const x = width / 2 + radius * spiral.radiusX * Math.cos(angle) * perspective;
  const y = height * spiral.centerY + radius * spiral.radiusY * Math.sin(angle) * perspective;
  const size = base * spiral.size * perspective * (1 + (spiral.heroScale - 1) * heroShare);
  const opacity =
    u < -0.15 ? Math.max(0, 1 + (u + 0.15) / 0.45) : Math.max(0, Math.min(1, (spiral.visible - u) / 3));
  const blur =
    u > spiral.blurStart ? Math.min(6, (u - spiral.blurStart) * 0.7) : u < -0.15 ? (-u - 0.15) * 8 : 0;
  const dim = Math.round(Math.max(0, Math.min(0.75, (u - 0.6) * 0.09)) * 40) / 40;
  const clampedLean = Math.max(-7, Math.min(7, lean * 60));
  return {
    blur: Math.round(blur * 2) / 2,
    dim,
    hero: Math.abs(u) < 0.5,
    live: u > -1.2 && u < spiral.live,
    opacity,
    size,
    tilt: clampedLean * (1 - Math.min(1, Math.abs(u) / 4)),
    x: x - size / 2,
    // The tile's top: the picture is 3:4, centred two thirds up.
    y: y - size * 0.667,
    zIndex: 1000 - Math.round((u < 0 ? -u * 3 : u) * 10),
  };
}

export const clampPosition = (position: number, count: number) =>
  Math.max(0, Math.min(count - 1, position));

// Where a flick comes to rest: the post the momentum would reach, decided
// when the finger lifts, so the glide always ends in the middle of one post.
export function restingIndex(position: number, velocity: number, count: number) {
  const limited = Math.max(-0.4, Math.min(0.4, velocity));
  return Math.round(clampPosition(position + limited / (1 - spiral.friction), count));
}

// One frame of a glide towards target.
export function glideStep(position: number, target: number) {
  const next = position + (target - position) * (1 - spiral.friction);
  return Math.abs(target - next) < 0.0015 ? target : next;
}

// Dragging past either end gives way only a little.
export function dragPosition(start: number, deltaPosts: number, count: number) {
  let next = start - deltaPosts;
  if (next < 0) next *= 0.35;
  if (next > count - 1) next = count - 1 + (next - count + 1) * 0.35;
  return next;
}

// Pixels of drag per post.
export const dragDistance = (width: number, height: number) => Math.min(width, height) * (0.1 + 0.18);
