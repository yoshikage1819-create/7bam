import type { EditorScreenStatus } from './editor';
import type { GroupScreenStatus } from './group';
import type { LocalMockPreview, ReaderPresentationState } from './reader';
import type {
  TodayCameraPermissionStatus,
  TodayOwnThemePostStatus,
  TodayThemeStatus,
  TodayTimezoneStatus,
} from './today';

// Development-only preview switcher. It is not a Product navigation model
// and does not confirm any Screen hierarchy, route, or copy.
export type LocalPreviewScreen = Exclude<LocalMockPreview, 'vision-cutout'>;

export const localPreviewMock = {
  title: 'Local preview（開発用・製品UIではありません）',
  accessibilityLabel: '開発用のlocal preview切替。製品UIではありません。',
  screenHint: '開発用プレビューの表示画面を切り替えます。',
  stateHint: '開発用プレビューの表示状態を切り替えます。データは変更されません。',
} as const;

export const localPreviewScreens = [
  { id: 'today', label: 'Today' },
  { id: 'group', label: 'Group' },
  { id: 'editor', label: 'Editor' },
  { id: 'reader', label: 'Reader' },
] as const satisfies readonly { id: LocalPreviewScreen; label: string }[];

export type TodayPreviewState = {
  cameraPermissionStatus: TodayCameraPermissionStatus;
  ownThemePostStatus: TodayOwnThemePostStatus;
  themeStatus: TodayThemeStatus;
  timezoneStatus: TodayTimezoneStatus;
};

const todayPrePost: TodayPreviewState = {
  cameraPermissionStatus: 'granted',
  ownThemePostStatus: 'none',
  themeStatus: 'ready',
  timezoneStatus: 'valid',
};

export const todayPreviewStates = {
  post: { ...todayPrePost, ownThemePostStatus: 'completed' },
  'pre-post': todayPrePost,
  'theme-loading': { ...todayPrePost, themeStatus: 'loading' },
  'theme-error': { ...todayPrePost, themeStatus: 'error' },
  'timezone-checking': { ...todayPrePost, timezoneStatus: 'checking' },
  'timezone-error': { ...todayPrePost, timezoneStatus: 'error' },
  'camera-checking': { ...todayPrePost, cameraPermissionStatus: 'checking' },
  'camera-denied': { ...todayPrePost, cameraPermissionStatus: 'denied' },
} as const satisfies Record<string, TodayPreviewState>;

export type TodayPreviewStateId = keyof typeof todayPreviewStates;

export const todayPreviewStateIds = Object.keys(
  todayPreviewStates,
) as TodayPreviewStateId[];

export function matchTodayPreviewState(
  state: TodayPreviewState,
): TodayPreviewStateId | undefined {
  return todayPreviewStateIds.find((id) => {
    const candidate: TodayPreviewState = todayPreviewStates[id];
    return (
      candidate.cameraPermissionStatus === state.cameraPermissionStatus &&
      candidate.ownThemePostStatus === state.ownThemePostStatus &&
      candidate.themeStatus === state.themeStatus &&
      candidate.timezoneStatus === state.timezoneStatus
    );
  });
}

export const screenStatusPreviewStateIds = [
  'loading',
  'ready',
  'error',
  'retrying',
] as const satisfies readonly (GroupScreenStatus & EditorScreenStatus)[];

export type ReaderPreviewZine = 'completed' | 'not-completed';

export type ReaderPreviewState = {
  presentationState: ReaderPresentationState;
  zine: ReaderPreviewZine;
};

export const readerPreviewStateIds = [
  ...screenStatusPreviewStateIds,
  'not-completed',
] as const;

export type ReaderPreviewStateId = (typeof readerPreviewStateIds)[number];

export function resolveReaderPreviewState(
  id: ReaderPreviewStateId,
): ReaderPreviewState {
  return id === 'not-completed'
    ? { presentationState: 'ready', zine: 'not-completed' }
    : { presentationState: id, zine: 'completed' };
}

export function matchReaderPreviewState(
  state: ReaderPreviewState,
): ReaderPreviewStateId | undefined {
  if (state.zine === 'completed') return state.presentationState;
  return state.presentationState === 'ready' ? 'not-completed' : undefined;
}
