import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import {
  todayCameraPermissionMock,
  todayPostMock,
  todayThemeMock,
  todayTimezoneMock,
  type TodayCameraPermissionStatus,
  type TodayOwnThemePostStatus,
  type TodayThemeStatus,
  type TodayTimezoneStatus,
} from './src/mocks/today';
import {
  editorMock,
  editorScreenStateMock,
  type EditorScreenStatus,
} from './src/mocks/editor';
import { doodleMock } from './src/mocks/doodle';
import type { DoodleStroke } from './src/doodle/strokeSchema';
import type { BundledStickerPlacement } from './src/stickers/stickerSchema';
import {
  createLocalDoodleHistoryState,
  localDoodleEditableAccess,
  reduceLocalDoodleHistory,
  type LocalDoodleHistoryAction,
  type LocalDoodleHistoryState,
} from './src/mocks/doodleHistory';
import {
  groupMock,
  type GroupScreenStatus,
} from './src/mocks/group';
import {
  readerMock,
  type LocalMockPreview,
  type ReaderPresentationState,
} from './src/mocks/reader';
import {
  matchReaderPreviewState,
  matchTodayPreviewState,
  readerPreviewStateIds,
  resolveReaderPreviewState,
  screenStatusPreviewStateIds,
  todayPreviewStateIds,
  todayPreviewStates,
  type LocalPreviewScreen,
  type ReaderPreviewStateId,
  type ReaderPreviewZine,
  type TodayPreviewStateId,
} from './src/mocks/preview';
import { DemoApp } from './src/demo/DemoApp';
import { GroupApp } from './src/group/GroupApp';
import { InAppBrowserGate } from './src/group/InAppBrowserGate';
import { isGroupApiConfigured } from './src/group/groupApi';
import { EditorLockScreen } from './src/screens/EditorLockScreen';
import { GroupScreen } from './src/screens/GroupScreen';
import { LocalPreviewSwitcher } from './src/screens/LocalPreviewSwitcher';
import { TodayPrePostScreen } from './src/screens/TodayPrePostScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';
import { VisionCutoutPrototypeScreen } from './src/screens/VisionCutoutPrototypeScreen';
import { AppErrorBoundary } from './src/ui/AppErrorBoundary';

// The web build is the demo handed to first users: Group sharing when the
// Server is configured, otherwise the single-device demo. EXPO_PUBLIC_7BAM_APP_MODE=solo
// always keeps the single-device demo. Native keeps the M1 local mock preview
// until its photo input is wired.
const appMode =
  process.env.EXPO_PUBLIC_7BAM_APP_MODE ??
  (Platform.OS === 'web' ? 'demo' : 'mock');

export default function App() {
  if (appMode === 'mock') return <LocalMockApp />;
  return (
    <AppErrorBoundary>
      <DemoRoot />
    </AppErrorBoundary>
  );
}

function DemoRoot() {
  if (appMode === 'solo') return <DemoApp />;
  if (appMode === 'group-preview') return <GroupApp />;
  if (appMode === 'demo') {
    // A link opened inside a chat app is first offered a way out to the
    // phone's own browser.
    return isGroupApiConfigured() ? (
      <InAppBrowserGate>
        <GroupApp />
      </InAppBrowserGate>
    ) : (
      <DemoApp />
    );
  }
  return <LocalMockApp />;
}

function LocalMockApp() {
  const [selectedLocalMockPreview, setLocalMockPreview] =
    useState<LocalMockPreview>(editorMock.initialPreview);
  const [visionCutoutPrototypeClosed, setVisionCutoutPrototypeClosed] =
    useState(false);
  const [readerPresentationState, setReaderPresentationState] =
    useState<ReaderPresentationState>(readerMock.initialPresentationState);
  const [readerPreviewZine, setReaderPreviewZine] =
    useState<ReaderPreviewZine>('completed');
  const [groupScreenStatus, setGroupScreenStatus] =
    useState<GroupScreenStatus>(groupMock.initialScreenStatus);
  const [editorScreenStatus, setEditorScreenStatus] =
    useState<EditorScreenStatus>(editorScreenStateMock.initialStatus);
  const [doodleHistory, setDoodleHistory] = useState<LocalDoodleHistoryState>(
    () =>
      createLocalDoodleHistoryState({
        snapshot: doodleMock.initialSnapshot,
      }),
  );
  const [themeStatus, setThemeStatus] = useState<TodayThemeStatus>(
    todayThemeMock.initialStatus,
  );
  const [timezoneStatus, setTimezoneStatus] = useState<TodayTimezoneStatus>(
    todayTimezoneMock.initialStatus,
  );
  const [cameraPermissionStatus, setCameraPermissionStatus] =
    useState<TodayCameraPermissionStatus>(
      todayCameraPermissionMock.initialStatus,
    );
  const [ownThemePostStatus, setOwnThemePostStatus] =
    useState<TodayOwnThemePostStatus>(
      todayPostMock.initialOwnThemePostStatus,
    );
  const themeRetryTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const timezoneRetryTimeout = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(
    undefined,
  );
  const cameraPermissionRetryTimeout = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined);

  useEffect(
    () => () => {
      if (themeRetryTimeout.current !== undefined) {
        clearTimeout(themeRetryTimeout.current);
      }
      if (timezoneRetryTimeout.current !== undefined) {
        clearTimeout(timezoneRetryTimeout.current);
      }
      if (cameraPermissionRetryTimeout.current !== undefined) {
        clearTimeout(cameraPermissionRetryTimeout.current);
      }
    },
    [],
  );

  const handleThemeRetry = useCallback(() => {
    if (themeRetryTimeout.current !== undefined) {
      clearTimeout(themeRetryTimeout.current);
    }

    setThemeStatus('loading');
    themeRetryTimeout.current = setTimeout(() => {
      setThemeStatus('ready');
      themeRetryTimeout.current = undefined;
    }, todayThemeMock.retryDelayMs);
  }, []);

  const handleTimezoneRetry = useCallback(() => {
    if (timezoneRetryTimeout.current !== undefined) {
      clearTimeout(timezoneRetryTimeout.current);
    }

    setTimezoneStatus('checking');
    timezoneRetryTimeout.current = setTimeout(() => {
      setTimezoneStatus('valid');
      timezoneRetryTimeout.current = undefined;
    }, todayTimezoneMock.retryDelayMs);
  }, []);

  const handleCameraPermissionRetry = useCallback(() => {
    if (cameraPermissionRetryTimeout.current !== undefined) {
      clearTimeout(cameraPermissionRetryTimeout.current);
    }

    setCameraPermissionStatus('checking');
    cameraPermissionRetryTimeout.current = setTimeout(() => {
      setCameraPermissionStatus('granted');
      cameraPermissionRetryTimeout.current = undefined;
    }, todayCameraPermissionMock.retryDelayMs);
  }, []);

  const handleReaderBack = useCallback(() => {
    setLocalMockPreview('today');
  }, []);

  const handleOpenCompletedGroupZine = useCallback(() => {
    setReaderPreviewZine('completed');
    setReaderPresentationState('ready');
    setLocalMockPreview('reader');
  }, []);

  const handleReaderRetry = useCallback(() => {
    setReaderPresentationState('retrying');
  }, []);

  const handleGroupRetry = useCallback(() => {
    setGroupScreenStatus('retrying');
  }, []);

  const handleEditorRetry = useCallback(() => {
    setEditorScreenStatus('retrying');
  }, []);

  const handleSelectPreviewScreen = useCallback(
    (screen: LocalPreviewScreen) => {
      setLocalMockPreview(screen);
    },
    [],
  );

  const handleSelectTodayPreviewState = useCallback((stateId: string) => {
    if (!todayPreviewStateIds.includes(stateId as TodayPreviewStateId)) return;
    // A pending mock retry must not overwrite the explicitly selected state.
    for (const timeout of [
      themeRetryTimeout,
      timezoneRetryTimeout,
      cameraPermissionRetryTimeout,
    ]) {
      if (timeout.current !== undefined) {
        clearTimeout(timeout.current);
        timeout.current = undefined;
      }
    }
    const next = todayPreviewStates[stateId as TodayPreviewStateId];
    setCameraPermissionStatus(next.cameraPermissionStatus);
    setOwnThemePostStatus(next.ownThemePostStatus);
    setThemeStatus(next.themeStatus);
    setTimezoneStatus(next.timezoneStatus);
  }, []);

  const handleSelectGroupPreviewState = useCallback((stateId: string) => {
    const next = screenStatusPreviewStateIds.find((id) => id === stateId);
    if (next) setGroupScreenStatus(next);
  }, []);

  const handleSelectEditorPreviewState = useCallback((stateId: string) => {
    const next = screenStatusPreviewStateIds.find((id) => id === stateId);
    if (next) setEditorScreenStatus(next);
  }, []);

  const handleSelectReaderPreviewState = useCallback((stateId: string) => {
    if (!readerPreviewStateIds.includes(stateId as ReaderPreviewStateId)) return;
    const next = resolveReaderPreviewState(stateId as ReaderPreviewStateId);
    setReaderPreviewZine(next.zine);
    setReaderPresentationState(next.presentationState);
  }, []);

  const handleVisionCutoutPrototypeBack = useCallback(() => {
    setVisionCutoutPrototypeClosed(true);
    setLocalMockPreview('editor');
  }, []);

  const dispatchDoodle = useCallback((action: LocalDoodleHistoryAction) => {
    setDoodleHistory((history) => reduceLocalDoodleHistory(history, action));
  }, []);

  const handleDoodleStartDrawing = useCallback(() => {
    dispatchDoodle({ type: 'start-drawing' });
  }, [dispatchDoodle]);

  const handleDoodleCompleteStroke = useCallback((stroke: DoodleStroke) => {
    dispatchDoodle({ stroke, type: 'complete-stroke' });
  }, [dispatchDoodle]);

  const handleDoodleEndDrawing = useCallback(() => {
    dispatchDoodle({ type: 'finish-drawing' });
  }, [dispatchDoodle]);

  const handleDoodleUndo = useCallback(() => {
    dispatchDoodle({ type: 'undo' });
  }, [dispatchDoodle]);

  const handleDoodleRedo = useCallback(() => {
    dispatchDoodle({ type: 'redo' });
  }, [dispatchDoodle]);

  const handleDoodleClearLayer = useCallback(() => {
    dispatchDoodle({ type: 'clear' });
  }, [dispatchDoodle]);

  const handlePlaceBundledSticker = useCallback((placement: BundledStickerPlacement) => {
    dispatchDoodle({ placement, type: 'place-bundled-sticker' });
  }, [dispatchDoodle]);

  const handleMoveBundledSticker = useCallback((placementId: string, direction: 'up' | 'down' | 'left' | 'right') => {
    dispatchDoodle({ direction, placementId, type: 'move-bundled-sticker' });
  }, [dispatchDoodle]);

  const handleScaleBundledSticker = useCallback((placementId: string, direction: 'smaller' | 'larger') => {
    dispatchDoodle({ direction, placementId, type: 'scale-bundled-sticker' });
  }, [dispatchDoodle]);

  const handleRotateBundledSticker = useCallback((placementId: string, direction: 'left' | 'right') => {
    dispatchDoodle({ direction, placementId, type: 'rotate-bundled-sticker' });
  }, [dispatchDoodle]);

  const handleMoveBundledStickerZOrder = useCallback((placementId: string, direction: 'backward' | 'forward') => {
    dispatchDoodle({ direction, placementId, type: 'move-bundled-sticker-z-order' });
  }, [dispatchDoodle]);

  const handleRemoveBundledSticker = useCallback((placementId: string) => {
    dispatchDoodle({ placementId, type: 'remove-bundled-sticker' });
  }, [dispatchDoodle]);

  const handleDoodleSave = useCallback(() => {
    setDoodleHistory((history) =>
      reduceLocalDoodleHistory(history, {
        requestId: `local-save-r${history.expectedRevision}`,
        type: 'start-local-save',
      }),
    );
  }, []);

  const handleDoodleAcknowledgeSave = useCallback(() => {
    setDoodleHistory((history) => {
      const pendingSave = history.pendingSave;
      return pendingSave
        ? reduceLocalDoodleHistory(history, {
            expectedRevision: pendingSave.expectedRevision,
            requestId: pendingSave.id,
            type: 'acknowledge-local-save',
          })
        : history;
    });
  }, []);

  const handleDoodlePreviewStaleAcknowledgement = useCallback(() => {
    setDoodleHistory((history) => {
      const saving = reduceLocalDoodleHistory(history, {
        requestId: `local-stale-r${history.expectedRevision}`,
        type: 'start-local-save',
      });
      const pendingSave = saving.pendingSave;
      return pendingSave
        ? reduceLocalDoodleHistory(saving, {
            expectedRevision: pendingSave.expectedRevision - 1,
            requestId: pendingSave.id,
            type: 'acknowledge-local-save',
          })
        : saving;
    });
  }, []);

  const handleDoodlePreviewFailure = useCallback(() => {
    dispatchDoodle({ type: 'preview-local-save-failure' });
  }, [dispatchDoodle]);

  const handleDoodleRetryFailure = useCallback(() => {
    setDoodleHistory((history) =>
      reduceLocalDoodleHistory(history, {
        serverRevision: history.expectedRevision,
        type: 'retry-local-save',
      }),
    );
  }, []);

  const handleDoodleRetryConflict = useCallback(() => {
    setDoodleHistory((history) =>
      reduceLocalDoodleHistory(history, {
        serverRevision: history.expectedRevision,
        type: 'retry-local-save',
      }),
    );
  }, []);

  const handleDoodleDiscardLocalChanges = useCallback(() => {
    dispatchDoodle({ type: 'discard-local-changes' });
  }, [dispatchDoodle]);

  const handleDoodleAdoptLatest = useCallback(() => {
    setDoodleHistory((history) =>
      reduceLocalDoodleHistory(history, {
        latestSnapshot: doodleMock.latestLocalFixture,
        serverRevision: history.expectedRevision + 1,
        type: 'adopt-latest-local-snapshot',
      }),
    );
  }, []);

  const handleDoodlePreviewLockLoss = useCallback(() => {
    dispatchDoodle({
      access: { ...localDoodleEditableAccess, lockStatus: 'other' },
      type: 'set-access',
    });
  }, [dispatchDoodle]);

  const handleDoodleRecoverLock = useCallback(() => {
    setDoodleHistory((history) => {
      const restoredAccess = reduceLocalDoodleHistory(history, {
        access: localDoodleEditableAccess,
        type: 'set-access',
      });
      return reduceLocalDoodleHistory(restoredAccess, {
        latestSnapshot: doodleMock.latestLocalFixture,
        serverRevision: restoredAccess.expectedRevision,
        type: 'recover-local-lock',
      });
    });
  }, []);

  const localMockPreview: LocalMockPreview =
    process.env.EXPO_PUBLIC_7BAM_LOCAL_PREVIEW === 'vision-cutout' &&
    !visionCutoutPrototypeClosed
      ? 'vision-cutout'
      : selectedLocalMockPreview;

  if (localMockPreview === 'vision-cutout') {
    return (
      <VisionCutoutPrototypeScreen onBack={handleVisionCutoutPrototypeBack} />
    );
  }

  const readerZine =
    readerPreviewZine === 'not-completed'
      ? readerMock.unavailableZine
      : readerMock.completedZine;

  let screen: ReactElement;
  let previewStateIds: readonly string[];
  let selectedPreviewStateId: string | undefined;
  let handleSelectPreviewState: (stateId: string) => void;

  if (localMockPreview === 'reader') {
    previewStateIds = readerPreviewStateIds;
    selectedPreviewStateId = matchReaderPreviewState({
      presentationState: readerPresentationState,
      zine: readerPreviewZine,
    });
    handleSelectPreviewState = handleSelectReaderPreviewState;
    screen = (
      <ReaderScreen
        onBack={handleReaderBack}
        onRetry={handleReaderRetry}
        presentationState={readerPresentationState}
        zine={readerZine}
      />
    );
  } else if (localMockPreview === 'group') {
    previewStateIds = screenStatusPreviewStateIds;
    selectedPreviewStateId = groupScreenStatus;
    handleSelectPreviewState = handleSelectGroupPreviewState;
    screen = (
      <GroupScreen
        onOpenCompletedZine={handleOpenCompletedGroupZine}
        onRetry={handleGroupRetry}
        status={groupScreenStatus}
      />
    );
  } else if (localMockPreview === 'editor') {
    previewStateIds = screenStatusPreviewStateIds;
    selectedPreviewStateId = editorScreenStatus;
    handleSelectPreviewState = handleSelectEditorPreviewState;
    screen = (
      <EditorLockScreen
        doodleHistory={doodleHistory}
        onDoodleAcknowledgeSave={handleDoodleAcknowledgeSave}
        onDoodleAdoptLatest={handleDoodleAdoptLatest}
        onDoodleClearLayer={handleDoodleClearLayer}
        onDoodleCompleteStroke={handleDoodleCompleteStroke}
        onDoodleDiscardLocalChanges={handleDoodleDiscardLocalChanges}
        onDoodleEndDrawing={handleDoodleEndDrawing}
        onDoodlePreviewLockLoss={handleDoodlePreviewLockLoss}
        onDoodlePreviewFailure={handleDoodlePreviewFailure}
        onDoodlePreviewStaleAcknowledgement={handleDoodlePreviewStaleAcknowledgement}
        onDoodleRedo={handleDoodleRedo}
        onDoodleRecoverLock={handleDoodleRecoverLock}
        onDoodleRetryConflict={handleDoodleRetryConflict}
        onDoodleRetryFailure={handleDoodleRetryFailure}
        onDoodleSave={handleDoodleSave}
        onDoodleStartDrawing={handleDoodleStartDrawing}
        onDoodleUndo={handleDoodleUndo}
        onPlaceBundledSticker={handlePlaceBundledSticker}
        onMoveBundledSticker={handleMoveBundledSticker}
        onScaleBundledSticker={handleScaleBundledSticker}
        onRotateBundledSticker={handleRotateBundledSticker}
        onMoveBundledStickerZOrder={handleMoveBundledStickerZOrder}
        onRemoveBundledSticker={handleRemoveBundledSticker}
        onRetry={handleEditorRetry}
        screenStatus={editorScreenStatus}
      />
    );
  } else {
    previewStateIds = todayPreviewStateIds;
    selectedPreviewStateId = matchTodayPreviewState({
      cameraPermissionStatus,
      ownThemePostStatus,
      themeStatus,
      timezoneStatus,
    });
    handleSelectPreviewState = handleSelectTodayPreviewState;
    screen = (
      <TodayPrePostScreen
        cameraPermissionStatus={cameraPermissionStatus}
        groupProgressStatus={todayPostMock.initialGroupProgressStatus}
        onCameraPermissionRetry={handleCameraPermissionRetry}
        onThemeRetry={handleThemeRetry}
        onTimezoneRetry={handleTimezoneRetry}
        ownThemePostStatus={ownThemePostStatus}
        themeStatus={themeStatus}
        timezoneStatus={timezoneStatus}
      />
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.screen}>{screen}</View>
      <LocalPreviewSwitcher
        onSelectScreen={handleSelectPreviewScreen}
        onSelectState={handleSelectPreviewState}
        screen={localMockPreview}
        selectedStateId={selectedPreviewStateId}
        stateIds={previewStateIds}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1 },
});
