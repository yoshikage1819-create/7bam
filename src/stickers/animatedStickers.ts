// Animated emoji Stickers: Noto Emoji Animation by Google (CC BY 4.0,
// https://googlefonts.github.io/noto-emoji-animation/), resized to 128 px (every other frame)
// animated WebP and served with the web app from public/stickers/anim/.
// See THIRD_PARTY_NOTICES.md.

export const animatedStickerKeys = ["fire", "joy", "rofl", "heart-eyes", "hearts-face", "holding-tears", "sob", "sunglasses", "partying", "exploding", "skull", "ghost", "eyes", "party-popper", "sparkles", "glowing-star", "sparkling-heart", "red-heart", "hundred", "collision", "thumbs-up", "clap", "rocket", "rainbow"] as const;
export type AnimatedStickerKey = (typeof animatedStickerKeys)[number];

export const animatedStickerNames: Readonly<Record<AnimatedStickerKey, string>> = {
  'fire': 'ほのお',
  'joy': 'うれし泣き',
  'rofl': '大笑い',
  'heart-eyes': 'ハートの目',
  'hearts-face': 'ラブラブ',
  'holding-tears': 'うるうる',
  'sob': '号泣',
  'sunglasses': 'サングラス',
  'partying': 'パーティー',
  'exploding': '頭ばくはつ',
  'skull': 'ドクロ',
  'ghost': 'おばけ',
  'eyes': '目',
  'party-popper': 'クラッカー',
  'sparkles': 'キラキラ',
  'glowing-star': 'きらぼし',
  'sparkling-heart': 'キラキラハート',
  'red-heart': '赤いハート',
  'hundred': '100点',
  'collision': 'ドカーン',
  'thumbs-up': 'いいね',
  'clap': 'はくしゅ',
  'rocket': 'ロケット',
  'rainbow': 'にじ',
};

// Relative to the page, like the app's other public files.
export function animatedStickerUrl(key: AnimatedStickerKey) {
  return `stickers/anim/${key}.webp`;
}

// One still frame, a few KB, for the sticker tray: showing all 24 moving
// files there downloaded about 2 MB at once.
export function animatedStickerStillUrl(key: AnimatedStickerKey) {
  return `stickers/anim/still/${key}.webp`;
}
