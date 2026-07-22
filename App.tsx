import { useCallback, useEffect, useRef, useState } from 'react';

import {
  todayCameraPermissionMock,
  todayPostMock,
  todayThemeMock,
  todayTimezoneMock,
  type TodayCameraPermissionStatus,
  type TodayThemeStatus,
  type TodayTimezoneStatus,
} from './src/mocks/today';
import {
  editorMock,
  editorScreenStateMock,
  type EditorScreenStatus,
} from './src/mocks/editor';
import { doodleMock, type LocalMockStroke } from './src/mocks/doodle';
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
import { EditorLockScreen } from './src/screens/EditorLockScreen';
import { GroupScreen } from './src/screens/GroupScreen';
import { TodayPrePostScreen } from './src/screens/TodayPrePostScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';

export default function App() {
  const [localMockPreview, setLocalMockPreview] =
    useState<LocalMockPreview>(editorMock.initialPreview);
  const [readerPresentationState, setReaderPresentationState] =
    useState<ReaderPresentationState>(readerMock.initialPresentationState);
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

  const dispatchDoodle = useCallback((action: LocalDoodleHistoryAction) => {
    setDoodleHistory((history) => reduceLocalDoodleHistory(history, action));
  }, []);

  const handleDoodleStartDrawing = useCallback(() => {
    dispatchDoodle({ type: 'start-drawing' });
  }, [dispatchDoodle]);

  const handleDoodleAddProvisionalStroke = useCallback(() => {
    setDoodleHistory((history) => {
      const stroke: LocalMockStroke = {
        id: `local-provisional-stroke-${history.present.length + history.past.length + history.future.length + 1}`,
        label: 'Provisional local mock stroke',
      };
      return reduceLocalDoodleHistory(history, {
        stroke,
        type: 'complete-stroke',
      });
    });
  }, []);

  const handleDoodleUndo = useCallback(() => {
    dispatchDoodle({ type: 'undo' });
  }, [dispatchDoodle]);

  const handleDoodleRedo = useCallback(() => {
    dispatchDoodle({ type: 'redo' });
  }, [dispatchDoodle]);

  const handleDoodleClearLayer = useCallback(() => {
    dispatchDoodle({ type: 'clear' });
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

  if (localMockPreview === 'reader') {
    return (
      <ReaderScreen
        onBack={handleReaderBack}
        onRetry={handleReaderRetry}
        presentationState={readerPresentationState}
        zine={readerMock.completedZine}
      />
    );
  }

  if (localMockPreview === 'group') {
    return (
      <GroupScreen
        onOpenCompletedZine={handleOpenCompletedGroupZine}
        onRetry={handleGroupRetry}
        status={groupScreenStatus}
      />
    );
  }

  if (localMockPreview === 'editor') {
    return (
      <EditorLockScreen
        doodleHistory={doodleHistory}
        onDoodleAddProvisionalStroke={handleDoodleAddProvisionalStroke}
        onDoodleAcknowledgeSave={handleDoodleAcknowledgeSave}
        onDoodleAdoptLatest={handleDoodleAdoptLatest}
        onDoodleClearLayer={handleDoodleClearLayer}
        onDoodleDiscardLocalChanges={handleDoodleDiscardLocalChanges}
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
        onRetry={handleEditorRetry}
        screenStatus={editorScreenStatus}
      />
    );
  }

  return (
    <TodayPrePostScreen
      cameraPermissionStatus={cameraPermissionStatus}
      groupProgressStatus={todayPostMock.initialGroupProgressStatus}
      onCameraPermissionRetry={handleCameraPermissionRetry}
      onThemeRetry={handleThemeRetry}
      onTimezoneRetry={handleTimezoneRetry}
      ownThemePostStatus={todayPostMock.initialOwnThemePostStatus}
      themeStatus={themeStatus}
      timezoneStatus={timezoneStatus}
    />
  );
}
