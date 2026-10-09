import {
  createEmptyPageDecorationSnapshot,
  createPageDecorationSnapshot,
  validatePageDecorationSnapshot,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema.ts';

// Single-device demo state. Everything lives on the device; nothing here is a
// physical schema, a Server contract, or a Group / Membership model.
export const demoStateVersion = 1 as const;
export const demoZineMaxPages = 8;
export const demoMaxPhotos = 60;
export const demoProfileNameMaxLength = 20;
export const demoZineTitleMaxLength = 30;

export type DemoPhotoKind = 'theme' | 'other';
export type DemoZineStatus = 'editing' | 'completed';

export type DemoPhoto = {
  createdAtMs: number;
  id: string;
  kind: DemoPhotoKind;
  localDate: string;
  themeTitle: string;
  uri: string;
};

export type DemoPage = {
  decoration: PageDecorationSnapshot;
  id: string;
  photoId: string;
};

export type DemoZine = {
  completedAtMs?: number;
  createdAtMs: number;
  id: string;
  pages: readonly DemoPage[];
  status: DemoZineStatus;
  title: string;
};

export type DemoState = {
  photos: readonly DemoPhoto[];
  profileName?: string;
  version: typeof demoStateVersion;
  zines: readonly DemoZine[];
};

export type DemoAction =
  | { name: string; type: 'set-profile-name' }
  | {
      createdAtMs: number;
      id: string;
      timezoneOffsetMinutes: number;
      type: 'add-photo';
      uri: string;
    }
  | { photoId: string; type: 'remove-photo' }
  | {
      createdAtMs: number;
      id: string;
      photoIds: readonly string[];
      title: string;
      type: 'create-zine';
    }
  | { title: string; type: 'rename-zine'; zineId: string }
  | {
      decoration: PageDecorationSnapshot;
      pageId: string;
      type: 'save-page-decoration';
      zineId: string;
    }
  | { completedAtMs: number; type: 'complete-zine'; zineId: string }
  | { type: 'reset' };

export const demoThemes = [
  { title: '影のかたち', description: 'いつもの道で、気になった影を一枚。' },
  { title: '窓のむこう', description: '窓ごしに見えたものを一枚。' },
  { title: 'まるいもの', description: '今日みつけた、まるいものを一枚。' },
  { title: '手のとどくところ', description: 'いま手をのばせば届くものを一枚。' },
  { title: '足もと', description: '立ち止まって、足もとを一枚。' },
  { title: 'あおいろ', description: '今日いちばん気になった青を一枚。' },
  { title: 'ひかりのあたる場所', description: '光がきれいだった場所を一枚。' },
  { title: 'すきま', description: 'ものとものの、すきまを一枚。' },
  { title: 'たべるまえ', description: '食べるまえの、ひと呼吸を一枚。' },
  { title: '帰りみち', description: '帰りみちで目にとまったものを一枚。' },
  { title: 'ならんでいるもの', description: 'ならんでいるものを一枚。' },
  { title: 'しずかなところ', description: '音がすくない場所を一枚。' },
  { title: '文字のある風景', description: '文字がうつりこんだ風景を一枚。' },
  { title: 'うえを見る', description: '見上げたところにあったものを一枚。' },
] as const;

export function createInitialDemoState(): DemoState {
  return { photos: [], version: demoStateVersion, zines: [] };
}

export function localDateKey(ms: number, timezoneOffsetMinutes: number) {
  if (!Number.isFinite(ms) || !Number.isFinite(timezoneOffsetMinutes)) {
    return undefined;
  }
  const shifted = new Date(ms - timezoneOffsetMinutes * 60_000);
  return Number.isNaN(shifted.getTime())
    ? undefined
    : shifted.toISOString().slice(0, 10);
}

export function themeForLocalDate(localDate: string) {
  const dayNumber = Math.floor(Date.parse(`${localDate}T00:00:00Z`) / 86_400_000);
  const index = Number.isFinite(dayNumber)
    ? ((dayNumber % demoThemes.length) + demoThemes.length) % demoThemes.length
    : 0;
  return demoThemes[index];
}

export function hasThemePostOn(state: DemoState, localDate: string) {
  return state.photos.some(
    (photo) => photo.localDate === localDate && photo.kind === 'theme',
  );
}

export function isPhotoReferenced(state: DemoState, photoId: string) {
  return state.zines.some((zine) =>
    zine.pages.some((page) => page.photoId === photoId),
  );
}

export function reduceDemoState(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case 'set-profile-name': {
      const name = normalizeText(action.name, demoProfileNameMaxLength);
      return name ? { ...state, profileName: name } : state;
    }
    case 'add-photo':
      return addPhoto(state, action);
    case 'remove-photo':
      // A photo that a ZINE still references is never removed.
      return isPhotoReferenced(state, action.photoId)
        ? state
        : {
            ...state,
            photos: state.photos.filter((photo) => photo.id !== action.photoId),
          };
    case 'create-zine':
      return createZine(state, action);
    case 'rename-zine': {
      const title = normalizeText(action.title, demoZineTitleMaxLength);
      return title
        ? updateEditingZine(state, action.zineId, (zine) => ({ ...zine, title }))
        : state;
    }
    case 'save-page-decoration':
      if (!validatePageDecorationSnapshot(action.decoration)) return state;
      return updateEditingZine(state, action.zineId, (zine) =>
        zine.pages.some((page) => page.id === action.pageId)
          ? {
              ...zine,
              pages: zine.pages.map((page) =>
                page.id === action.pageId
                  ? { ...page, decoration: action.decoration }
                  : page,
              ),
            }
          : zine,
      );
    case 'complete-zine':
      return Number.isFinite(action.completedAtMs)
        ? updateEditingZine(state, action.zineId, (zine) => ({
            ...zine,
            completedAtMs: action.completedAtMs,
            status: 'completed',
          }))
        : state;
    case 'reset':
      return createInitialDemoState();
  }
}

function addPhoto(
  state: DemoState,
  action: Extract<DemoAction, { type: 'add-photo' }>,
): DemoState {
  const localDate = localDateKey(action.createdAtMs, action.timezoneOffsetMinutes);
  if (
    !localDate ||
    !isNonEmptyString(action.id) ||
    !isNonEmptyString(action.uri) ||
    state.photos.length >= demoMaxPhotos ||
    state.photos.some((photo) => photo.id === action.id)
  ) {
    return state;
  }

  // The first photo of a local day is the Theme post; Other only exists after it.
  const kind: DemoPhotoKind = hasThemePostOn(state, localDate) ? 'other' : 'theme';
  return {
    ...state,
    photos: [
      ...state.photos,
      {
        createdAtMs: action.createdAtMs,
        id: action.id,
        kind,
        localDate,
        themeTitle: themeForLocalDate(localDate).title,
        uri: action.uri,
      },
    ],
  };
}

function createZine(
  state: DemoState,
  action: Extract<DemoAction, { type: 'create-zine' }>,
): DemoState {
  const title = normalizeText(action.title, demoZineTitleMaxLength);
  const uniquePhotoIds = [...new Set(action.photoIds)];
  const decoration = createEmptyPageDecorationSnapshot();
  if (
    !title ||
    !decoration ||
    !isNonEmptyString(action.id) ||
    !Number.isFinite(action.createdAtMs) ||
    uniquePhotoIds.length === 0 ||
    uniquePhotoIds.length !== action.photoIds.length ||
    uniquePhotoIds.length > demoZineMaxPages ||
    state.zines.some((zine) => zine.id === action.id) ||
    !uniquePhotoIds.every((photoId) =>
      state.photos.some((photo) => photo.id === photoId),
    )
  ) {
    return state;
  }

  return {
    ...state,
    zines: [
      ...state.zines,
      {
        createdAtMs: action.createdAtMs,
        id: action.id,
        pages: uniquePhotoIds.map((photoId, index) => ({
          decoration,
          id: `${action.id}-page-${index + 1}`,
          photoId,
        })),
        status: 'editing',
        title,
      },
    ],
  };
}

// A completed ZINE is permanently locked: every mutation goes through here.
function updateEditingZine(
  state: DemoState,
  zineId: string,
  update: (zine: DemoZine) => DemoZine,
): DemoState {
  const target = state.zines.find((zine) => zine.id === zineId);
  if (!target || target.status !== 'editing') return state;
  const next = update(target);
  return next === target
    ? state
    : {
        ...state,
        zines: state.zines.map((zine) => (zine.id === zineId ? next : zine)),
      };
}

// Rebuilds state from untrusted persisted data. Anything invalid is dropped
// rather than repaired, and a ZINE never keeps a Page without its photo.
export function restoreDemoState(value: unknown): DemoState {
  if (!isRecord(value) || value.version !== demoStateVersion) {
    return createInitialDemoState();
  }

  const photoIds = new Set<string>();
  const photos: DemoPhoto[] = [];
  for (const photo of Array.isArray(value.photos) ? value.photos : []) {
    if (
      photos.length < demoMaxPhotos &&
      isDemoPhoto(photo) &&
      !photoIds.has(photo.id)
    ) {
      photoIds.add(photo.id);
      photos.push(photo);
    }
  }
  const zines: DemoZine[] = [];
  for (const candidate of Array.isArray(value.zines) ? value.zines : []) {
    const zine = restoreZine(candidate, photoIds);
    if (zine && !zines.some((existing) => existing.id === zine.id)) {
      zines.push(zine);
    }
  }
  const profileName =
    typeof value.profileName === 'string'
      ? normalizeText(value.profileName, demoProfileNameMaxLength)
      : undefined;

  return {
    photos,
    ...(profileName ? { profileName } : {}),
    version: demoStateVersion,
    zines,
  };
}

function restoreZine(value: unknown, photoIds: ReadonlySet<string>) {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.title !== 'string' ||
    typeof value.createdAtMs !== 'number' ||
    !Number.isFinite(value.createdAtMs) ||
    (value.status !== 'editing' && value.status !== 'completed') ||
    !Array.isArray(value.pages) ||
    value.pages.length === 0 ||
    value.pages.length > demoZineMaxPages
  ) {
    return undefined;
  }
  const title = normalizeText(value.title, demoZineTitleMaxLength);
  if (!title) return undefined;

  const pages: DemoPage[] = [];
  for (const page of value.pages) {
    if (
      !isRecord(page) ||
      !isNonEmptyString(page.id) ||
      !isNonEmptyString(page.photoId) ||
      !photoIds.has(page.photoId) ||
      !isRecord(page.decoration)
    ) {
      return undefined;
    }
    const decoration = createPageDecorationSnapshot(
      page.decoration as Partial<PageDecorationSnapshot>,
    );
    if (!decoration) return undefined;
    pages.push({ decoration, id: page.id, photoId: page.photoId });
  }

  const zine: DemoZine = {
    createdAtMs: value.createdAtMs,
    id: value.id,
    pages,
    status: value.status,
    title,
  };
  return value.status === 'completed' &&
    typeof value.completedAtMs === 'number' &&
    Number.isFinite(value.completedAtMs)
    ? { ...zine, completedAtMs: value.completedAtMs }
    : zine;
}

function isDemoPhoto(value: unknown): value is DemoPhoto {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.uri) &&
    (value.kind === 'theme' || value.kind === 'other') &&
    typeof value.localDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.localDate) &&
    typeof value.themeTitle === 'string' &&
    typeof value.createdAtMs === 'number' &&
    Number.isFinite(value.createdAtMs)
  );
}

function normalizeText(value: string, maxLength: number) {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed.slice(0, maxLength) : undefined;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
