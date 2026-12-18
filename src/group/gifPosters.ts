// Still pictures of posts. Only a few GIFs play at once (the Feed's hero and
// the next ones, the grid cells on screen); the rest show a small still of
// their first frame, which costs the phone far less than the full picture.
// Stills are made one or two at a time, nearest first, and kept for the
// session by the post's Storage path.

import { useEffect, useState } from 'react';

const stills = new Map<string, string>();
const listeners = new Set<() => void>();
const posterWidth = 150;
// Full pictures loaded at the same time only to make stills.
const maxLoading = 2;

let queue: { objectPath: string; url: string }[] = [];
const loading = new Set<string>();
const failed = new Set<string>();

function notify() {
  for (const listener of listeners) listener();
}

// The still of a post, when one was made.
export function posterOf(objectPath: string) {
  return stills.get(objectPath);
}

function snapshot(objectPath: string, image: HTMLImageElement) {
  if (stills.has(objectPath)) return true;
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) return false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = posterWidth;
    canvas.height = Math.round((posterWidth * height) / width);
    const context = canvas.getContext('2d');
    if (!context) return false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    stills.set(objectPath, canvas.toDataURL('image/jpeg', 0.8));
    return true;
  } catch {
    // A picture the canvas may not read (no CORS).
    return false;
  }
}

// Called when an <img> showing the full picture has loaded. Browsers draw
// the frame on screen; right after loading that is the first one.
export function rememberPoster(objectPath: string, image: HTMLImageElement) {
  if (typeof document === 'undefined') return;
  if (snapshot(objectPath, image)) notify();
}

function pump() {
  while (loading.size < maxLoading && queue.length > 0) {
    const next = queue.shift();
    if (!next || stills.has(next.objectPath) || loading.has(next.objectPath)) continue;
    const { objectPath, url } = next;
    loading.add(objectPath);
    const image = new Image();
    if (!url.startsWith('data:')) image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => {
      loading.delete(objectPath);
      if (snapshot(objectPath, image)) notify();
      else failed.add(objectPath);
      pump();
    };
    image.onerror = () => {
      loading.delete(objectPath);
      failed.add(objectPath);
      pump();
    };
    image.src = url;
  }
}

// Asks for stills of these posts, nearest first. A new call replaces the
// waiting list, so scrolling on does not wait for posts left behind.
export function requestPosters(wanted: readonly { objectPath: string; url: string | undefined }[]) {
  if (typeof document === 'undefined') return;
  queue = wanted.filter(
    (item): item is { objectPath: string; url: string } =>
      item.url !== undefined && !stills.has(item.objectPath) && !failed.has(item.objectPath),
  );
  pump();
}

// A still could not be made (no CORS): the full picture is shown instead.
export function posterFailed(objectPath: string) {
  return failed.has(objectPath);
}

// Re-renders the caller when a new still is ready.
export function usePosterVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const listener = () => setVersion((value) => value + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return version;
}

// What an <img> should show: the full picture while it plays, else its
// still. Without a still yet: nothing (a quiet placeholder), unless no still
// can be made, then the full picture.
export function pictureSource(objectPath: string, url: string | undefined, playing: boolean) {
  if (playing) return url;
  return posterOf(objectPath) ?? (failed.has(objectPath) ? url : undefined);
}
