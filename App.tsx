import { useCallback, useEffect, useRef, useState } from 'react';

import { todayThemeMock, type TodayThemeStatus } from './src/mocks/today';
import { TodayPrePostScreen } from './src/screens/TodayPrePostScreen';

export default function App() {
  const [themeStatus, setThemeStatus] = useState<TodayThemeStatus>(
    todayThemeMock.initialStatus,
  );
  const retryTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(
    () => () => {
      if (retryTimeout.current !== undefined) {
        clearTimeout(retryTimeout.current);
      }
    },
    [],
  );

  const handleRetry = useCallback(() => {
    if (retryTimeout.current !== undefined) {
      clearTimeout(retryTimeout.current);
    }

    setThemeStatus('loading');
    retryTimeout.current = setTimeout(() => {
      setThemeStatus('ready');
      retryTimeout.current = undefined;
    }, todayThemeMock.retryDelayMs);
  }, []);

  return (
    <TodayPrePostScreen
      onRetry={handleRetry}
      themeStatus={themeStatus}
    />
  );
}
