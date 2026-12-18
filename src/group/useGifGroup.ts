// The GIFs of the Group on screen, everyone's sticker layers on them, and
// replying with a sticker. Shared by Feed, Group and the detail view, so a
// sticker given in one shows in the others at once.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { AnimatedStickerKey } from '../stickers/animatedStickers';
import {
  createEmptyPageDecorationSnapshot,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import type { GroupMember, GroupPost, GroupSummary, PostLayer } from './groupApiMapping';
import { memberAvatarPaths } from './groupLogic';
import { feedOf } from './groupTodayLogic';
import type { GroupScreenContext } from './GroupScreens';
import { createUuid, useLiveData } from './groupUi';
import { addReplySticker, moveReplySticker, ownLayerOf, replyStickerId } from './postStickers';

const refreshIntervalMs = 15_000;

export type GifGroupData = {
  // Every Group the viewer is in, for choosing where to post.
  groups: GroupSummary[];
  iconPath?: string;
  layers: PostLayer[];
  members: GroupMember[];
  // Newest first.
  posts: GroupPost[];
};

type OwnLayer = { createdAt: string; decoration: PageDecorationSnapshot; revision: number };

export function useGifGroup(context: GroupScreenContext, onSaveFailed: () => void) {
  const { api, ensureUrls, groupId, memberId } = context;
  const live = useLiveData(async (): Promise<GifGroupData> => {
    const [posts, members, layers, groups] = await Promise.all([
      api.listPosts(groupId),
      api.listMembers(groupId),
      api.listPostLayers(groupId).catch(() => [] as PostLayer[]),
      api.listGroups(),
    ]);
    const iconPath = groups.find((group) => group.id === groupId)?.iconPath;
    const newest = feedOf(posts);
    ensureUrls([
      ...newest.map((post) => post.objectPath),
      ...memberAvatarPaths(members),
      ...(iconPath ? [iconPath] : []),
    ]);
    return { groups, iconPath, layers, members, posts: newest };
  }, refreshIntervalMs);

  // The viewer's own layers changed here, newer than what was last read.
  const [own, setOwn] = useState<Readonly<Record<string, OwnLayer>>>({});
  const ownRef = useRef(own);
  useEffect(() => {
    ownRef.current = own;
  });
  const dataRef = useRef(live.data);
  useEffect(() => {
    dataRef.current = live.data;
  });
  const saving = useRef(new Set<string>());
  const waiting = useRef(new Map<string, PageDecorationSnapshot>());
  const flushRef = useRef<(postId: string) => void>(() => undefined);
  const failedRef = useRef(onSaveFailed);
  useEffect(() => {
    failedRef.current = onSaveFailed;
  });

  const ownOf = useCallback(
    (postId: string): OwnLayer => {
      const local = ownRef.current[postId];
      if (local) return local;
      const read = ownLayerOf(dataRef.current?.layers ?? [], postId, memberId);
      const found = dataRef.current?.layers.find(
        (layer) => layer.postId === postId && layer.memberId === memberId,
      );
      return {
        createdAt: found?.createdAt ?? new Date().toISOString(),
        decoration: read.decoration ?? (createEmptyPageDecorationSnapshot() as PageDecorationSnapshot),
        revision: read.revision,
      };
    },
    [memberId],
  );

  // Saves one post's layer; changes made meanwhile wait and go next, so the
  // Server always gets them in order and with the right revision.
  const flush = useCallback(
    (postId: string) => {
      if (saving.current.has(postId)) return;
      const next = waiting.current.get(postId);
      if (!next) return;
      waiting.current.delete(postId);
      saving.current.add(postId);
      const base = ownOf(postId);
      api.savePostLayer(postId, base.revision, next).then(
        (result) => {
          saving.current.delete(postId);
          const current = ownOf(postId);
          if (result.saved) {
            setOwn((value) => ({ ...value, [postId]: { ...current, revision: result.revision } }));
          } else {
            // Changed elsewhere meanwhile: the Server's layer wins.
            waiting.current.delete(postId);
            const decoration =
              result.decoration ?? (createEmptyPageDecorationSnapshot() as PageDecorationSnapshot);
            setOwn((value) => ({
              ...value,
              [postId]: { createdAt: current.createdAt, decoration, revision: result.revision },
            }));
            failedRef.current();
            return;
          }
          flushRef.current(postId);
        },
        () => {
          saving.current.delete(postId);
          waiting.current.delete(postId);
          failedRef.current();
          void live.reload().then(() => {
            setOwn((value) => {
              const rest = { ...value };
              delete rest[postId];
              return rest;
            });
          });
        },
      );
    },
    [api, live, ownOf],
  );

  useEffect(() => {
    flushRef.current = flush;
  });

  const change = useCallback(
    (postId: string, next: PageDecorationSnapshot) => {
      const current = ownOf(postId);
      setOwn((value) => ({ ...value, [postId]: { ...current, decoration: next } }));
      ownRef.current = { ...ownRef.current, [postId]: { ...current, decoration: next } };
      waiting.current.set(postId, next);
      flush(postId);
    },
    [flush, ownOf],
  );

  // A sticker from the tray, put somewhere on the GIF. False when it could not.
  const addSticker = useCallback(
    (postId: string, key: AnimatedStickerKey) => {
      const next = addReplySticker(ownOf(postId).decoration, replyStickerId(key), `reply-${createUuid()}`);
      if (!next) return false;
      change(postId, next);
      return true;
    },
    [change, ownOf],
  );

  // Moves one of the viewer's stickers; saved when the finger lifts.
  const moveSticker = useCallback(
    (postId: string, placementId: string, x: number, y: number, save: boolean) => {
      const next = moveReplySticker(ownOf(postId).decoration, placementId, x, y);
      if (!next) return;
      if (save) {
        change(postId, next);
        return;
      }
      const current = ownOf(postId);
      ownRef.current = { ...ownRef.current, [postId]: { ...current, decoration: next } };
      setOwn((value) => ({ ...value, [postId]: { ...current, decoration: next } }));
    },
    [change, ownOf],
  );

  // Everyone's layers, with the viewer's own as changed here.
  const layers = useMemo(() => {
    const read = live.data?.layers ?? [];
    const changed = Object.keys(own);
    if (changed.length === 0) return read;
    return [
      ...read.filter((layer) => !(layer.memberId === memberId && changed.includes(layer.postId))),
      ...changed.map(
        (postId): PostLayer => ({
          createdAt: own[postId].createdAt,
          decoration: own[postId].decoration,
          memberId,
          postId,
          revision: own[postId].revision,
        }),
      ),
    ];
  }, [live.data, memberId, own]);

  return { addSticker, layers, live, moveSticker };
}

export type GifGroup = ReturnType<typeof useGifGroup>;
