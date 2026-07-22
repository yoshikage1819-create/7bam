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
import { readerMock, type LocalMockPreview } from './src/mocks/reader';
import { editorMock } from './src/mocks/editor';
import { EditorLockScreen } from './src/screens/EditorLockScreen';
import { GroupScreen } from './src/screens/GroupScreen';
import { TodayPrePostScreen } from './src/screens/TodayPrePostScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';

export default function App() {
  const [localMockPreview, setLocalMockPreview] =
    useState<LocalMockPreview>(editorMock.initialPreview);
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
    setLocalMockPreview('reader');
  }, []);

  if (localMockPreview === 'reader') {
    return (
      <ReaderScreen
        onBack={handleReaderBack}
        zine={readerMock.completedZine}
      />
    );
  }

  if (localMockPreview === 'group') {
    return <GroupScreen onOpenCompletedZine={handleOpenCompletedGroupZine} />;
  }

  if (localMockPreview === 'editor') {
    return <EditorLockScreen />;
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
