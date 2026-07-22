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
import {
  doodleMock,
  type DoodleHistoryEntry,
  type DoodleToolState,
  type LocalDoodleLayer,
  type LocalMockStroke,
} from './src/mocks/doodle';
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
  const [doodleState, setDoodleState] = useState<DoodleToolState>(
    doodleMock.initialState,
  );
  const [doodleLayer, setDoodleLayer] = useState<LocalDoodleLayer>(
    doodleMock.initialLayer,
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

  const handleDoodleStartDrawing = useCallback(() => {
    setDoodleState('drawing');
  }, []);

  const handleDoodleAddProvisionalStroke = useCallback(() => {
    setDoodleLayer((layer) => {
      const stroke: LocalMockStroke = {
        id: `local-provisional-stroke-${layer.strokes.length + layer.undoStack.length + layer.redoStack.length + 1}`,
        label: 'Provisional local mock stroke',
      };
      const historyEntry: DoodleHistoryEntry = { kind: 'stroke', stroke };

      return {
        redoStack: [],
        strokes: [...layer.strokes, stroke],
        undoStack: [...layer.undoStack, historyEntry],
      };
    });
    setDoodleState('idle');
  }, []);

  const handleDoodleUndo = useCallback(() => {
    setDoodleLayer((layer) => {
      const historyEntry = layer.undoStack.at(-1);
      if (!historyEntry) {
        return layer;
      }

      const strokes =
        historyEntry.kind === 'stroke'
          ? layer.strokes.filter((stroke) => stroke.id !== historyEntry.stroke.id)
          : historyEntry.strokes;

      return {
        redoStack: [...layer.redoStack, historyEntry],
        strokes,
        undoStack: layer.undoStack.slice(0, -1),
      };
    });
  }, []);

  const handleDoodleRedo = useCallback(() => {
    setDoodleLayer((layer) => {
      const historyEntry = layer.redoStack.at(-1);
      if (!historyEntry) {
        return layer;
      }

      const strokes =
        historyEntry.kind === 'stroke'
          ? [...layer.strokes, historyEntry.stroke]
          : [];

      return {
        redoStack: layer.redoStack.slice(0, -1),
        strokes,
        undoStack: [...layer.undoStack, historyEntry],
      };
    });
  }, []);

  const handleDoodleClearLayer = useCallback(() => {
    setDoodleLayer((layer) => {
      if (layer.strokes.length === 0) {
        return layer;
      }

      const historyEntry: DoodleHistoryEntry = {
        kind: 'clear',
        strokes: layer.strokes,
      };

      return {
        redoStack: [],
        strokes: [],
        undoStack: [...layer.undoStack, historyEntry],
      };
    });
  }, []);

  const handleDoodleSave = useCallback(() => {
    setDoodleState('saving');
  }, []);

  const handleDoodlePreviewFailure = useCallback(() => {
    setDoodleState('failed');
  }, []);

  const handleDoodleRetry = useCallback(() => {
    setDoodleState('saving');
  }, []);

  const handleDoodleDiscardFailure = useCallback(() => {
    setDoodleState('idle');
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
        doodleLayer={doodleLayer}
        doodleState={doodleState}
        onDoodleAddProvisionalStroke={handleDoodleAddProvisionalStroke}
        onDoodleClearLayer={handleDoodleClearLayer}
        onDoodleDiscardFailure={handleDoodleDiscardFailure}
        onDoodlePreviewFailure={handleDoodlePreviewFailure}
        onDoodleRedo={handleDoodleRedo}
        onDoodleRetry={handleDoodleRetry}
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
