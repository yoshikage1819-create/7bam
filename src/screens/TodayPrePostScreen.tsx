import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  todayCameraPermissionMock,
  todayPostMock,
  todayPrePostMock,
  todayThemeMock,
  todayTimezoneMock,
  type TodayCameraPermissionStatus,
  type TodayGroupProgressStatus,
  type TodayOwnThemePostStatus,
  type TodayThemeStatus,
  type TodayTimezoneStatus,
} from '../mocks/today';
import { prototypeTokens } from '../theme/tokens';
import { TodayPostScreen } from './TodayPostScreen';

type TodayPrePostScreenProps = {
  cameraPermissionStatus?: TodayCameraPermissionStatus;
  groupProgressStatus?: TodayGroupProgressStatus;
  onCameraPress?: () => void;
  onCameraPermissionRetry?: () => void;
  onThemeRetry?: () => void;
  onTimezoneRetry?: () => void;
  ownThemePostStatus?: TodayOwnThemePostStatus;
  themeStatus?: TodayThemeStatus;
  timezoneStatus?: TodayTimezoneStatus;
};

export function TodayPrePostScreen({
  cameraPermissionStatus = 'granted',
  groupProgressStatus = todayPostMock.initialGroupProgressStatus,
  onCameraPress = () => undefined,
  onCameraPermissionRetry = () => undefined,
  onThemeRetry = () => undefined,
  onTimezoneRetry = () => undefined,
  ownThemePostStatus = todayPostMock.initialOwnThemePostStatus,
  themeStatus = 'ready',
  timezoneStatus = 'valid',
}: TodayPrePostScreenProps) {
  const hasValidTimezone = timezoneStatus === 'valid';
  const isOwnThemePostCompleted = ownThemePostStatus === 'completed';
  const contextLabel = isOwnThemePostCompleted
    ? `${todayPostMock.currentUserLabel}、${todayPrePostMock.groupName}、${todayPrePostMock.dayLabel}`
    : `${todayPrePostMock.groupName}、${todayPrePostMock.dayLabel}`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          accessibilityLabel={
            hasValidTimezone
              ? contextLabel
              : todayPrePostMock.groupName
          }
          accessibilityRole="summary"
          accessible
          style={styles.context}
        >
          <Text style={styles.contextText}>
            {hasValidTimezone && isOwnThemePostCompleted
              ? `${todayPostMock.currentUserLabel}・`
              : null}
            {todayPrePostMock.groupName}
            {hasValidTimezone ? `・${todayPrePostMock.dayLabel}` : null}
          </Text>
        </View>

        {timezoneStatus === 'checking' ? <TimezoneCheckingState /> : null}
        {timezoneStatus === 'error' ? (
          <TimezoneErrorState onRetry={onTimezoneRetry} />
        ) : null}
        {timezoneStatus === 'valid' && isOwnThemePostCompleted ? (
          <TodayPostScreen
            groupProgressStatus={groupProgressStatus}
            isOtherAvailable={isOwnThemePostCompleted}
          />
        ) : null}
        {timezoneStatus === 'valid' && !isOwnThemePostCompleted ? (
          <ThemeState
            cameraPermissionStatus={cameraPermissionStatus}
            onCameraPress={onCameraPress}
            onCameraPermissionRetry={onCameraPermissionRetry}
            onRetry={onThemeRetry}
            status={themeStatus}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ThemeState({
  cameraPermissionStatus,
  onCameraPress,
  onCameraPermissionRetry,
  onRetry,
  status,
}: {
  cameraPermissionStatus: TodayCameraPermissionStatus;
  onCameraPress: () => void;
  onCameraPermissionRetry: () => void;
  onRetry: () => void;
  status: TodayThemeStatus;
}) {
  return (
    <>
      {status === 'loading' ? <ThemeLoadingState /> : null}
      {status === 'ready' ? (
        <ThemeReadyState
          cameraPermissionStatus={cameraPermissionStatus}
          onCameraPress={onCameraPress}
          onCameraPermissionRetry={onCameraPermissionRetry}
        />
      ) : null}
      {status === 'error' ? <ThemeErrorState onRetry={onRetry} /> : null}
    </>
  );
}

function TimezoneCheckingState() {
  const { checking } = todayTimezoneMock;

  return (
    <View
      accessibilityLabel={`${checking.title}。${checking.description}`}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessible
      style={styles.stateBlock}
      testID="today-timezone-checking"
    >
      <ActivityIndicator
        accessible={false}
        color={color.actionPrimary}
        size="large"
        style={styles.loadingIndicator}
      />
      <Text style={styles.stateTitle}>{checking.title}</Text>
      <Text style={styles.stateDescription}>{checking.description}</Text>
    </View>
  );
}

function TimezoneErrorState({ onRetry }: { onRetry: () => void }) {
  const { error } = todayTimezoneMock;

  return (
    <>
      <View
        accessibilityLabel={`${error.title}。${error.impact}${error.guidance}`}
        accessibilityLiveRegion="assertive"
        accessibilityRole="alert"
        accessible
        style={styles.stateBlock}
        testID="today-timezone-error"
      >
        <Text style={styles.stateLabel}>{error.label}</Text>
        <Text style={styles.stateTitle}>{error.title}</Text>
        <Text style={styles.stateDescription}>{error.impact}</Text>
        <Text style={styles.stateGuidance}>{error.guidance}</Text>
      </View>

      <View style={styles.actionBlock}>
        <Pressable
          accessibilityHint={error.retryAccessibilityHint}
          accessibilityLabel={error.retryAccessibilityLabel}
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.primaryAction,
            pressed && styles.primaryActionPressed,
          ]}
          testID="today-timezone-retry"
        >
          <Text style={styles.primaryActionLabel}>{error.retryLabel}</Text>
        </Pressable>
      </View>
    </>
  );
}

function ThemeLoadingState() {
  const { loading } = todayThemeMock;

  return (
    <View
      accessibilityLabel={`${loading.title}。${loading.description}`}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessible
      style={styles.stateBlock}
      testID="today-theme-loading"
    >
      <ActivityIndicator
        accessible={false}
        color={color.actionPrimary}
        size="large"
        style={styles.loadingIndicator}
      />
      <Text style={styles.stateTitle}>{loading.title}</Text>
      <Text style={styles.stateDescription}>{loading.description}</Text>
    </View>
  );
}

function ThemeReadyState({
  cameraPermissionStatus,
  onCameraPress,
  onCameraPermissionRetry,
}: {
  cameraPermissionStatus: TodayCameraPermissionStatus;
  onCameraPress: () => void;
  onCameraPermissionRetry: () => void;
}) {
  return (
    <>
      <View style={styles.themeBlock} testID="today-theme-ready">
        <Text accessibilityRole="header" style={styles.themeTitle}>
          {todayPrePostMock.themeTitle}
        </Text>
        <Text style={styles.themeDescription}>
          {todayPrePostMock.themeDescription}
        </Text>
      </View>

      <View style={styles.actionBlock}>
        <Text style={styles.deadline}>{todayPrePostMock.deadlineLabel}</Text>
        {cameraPermissionStatus === 'checking' ? (
          <CameraPermissionCheckingState />
        ) : null}
        {cameraPermissionStatus === 'denied' ? (
          <CameraPermissionDeniedState onRetry={onCameraPermissionRetry} />
        ) : null}
        {cameraPermissionStatus === 'granted' ? (
          <CameraAction onCameraPress={onCameraPress} />
        ) : null}
      </View>
    </>
  );
}

function CameraPermissionCheckingState() {
  const { checking } = todayCameraPermissionMock;

  return (
    <View
      accessibilityLabel={`${checking.title}。${checking.description}`}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessible
      style={styles.permissionState}
      testID="today-camera-permission-checking"
    >
      <ActivityIndicator
        accessible={false}
        color={color.actionPrimary}
        size="small"
        style={styles.permissionIndicator}
      />
      <Text style={styles.stateTitle}>{checking.title}</Text>
      <Text style={styles.stateDescription}>{checking.description}</Text>
    </View>
  );
}

function CameraPermissionDeniedState({ onRetry }: { onRetry: () => void }) {
  const { denied } = todayCameraPermissionMock;

  return (
    <>
      <View
        accessibilityLabel={`${denied.title}。${denied.impact}${denied.guidance}`}
        accessibilityLiveRegion="assertive"
        accessibilityRole="alert"
        accessible
        style={styles.permissionState}
        testID="today-camera-permission-denied"
      >
        <Text style={styles.stateLabel}>{denied.label}</Text>
        <Text style={styles.stateTitle}>{denied.title}</Text>
        <Text style={styles.stateDescription}>{denied.impact}</Text>
        <Text style={styles.stateGuidance}>{denied.guidance}</Text>
      </View>
      <Pressable
        accessibilityHint={denied.retryAccessibilityHint}
        accessibilityLabel={denied.retryAccessibilityLabel}
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [
          styles.primaryAction,
          pressed && styles.primaryActionPressed,
        ]}
        testID="today-camera-permission-retry"
      >
        <Text style={styles.primaryActionLabel}>{denied.retryLabel}</Text>
      </Pressable>
    </>
  );
}

function CameraAction({ onCameraPress }: { onCameraPress: () => void }) {
  return (
    <Pressable
      accessibilityHint="このモックではカメラは開きません"
      accessibilityLabel="今日のテーマの写真を撮る"
      accessibilityRole="button"
      onPress={onCameraPress}
      style={({ pressed }) => [
        styles.primaryAction,
        pressed && styles.primaryActionPressed,
      ]}
      testID="today-camera-action"
    >
      <Text style={styles.primaryActionLabel}>写真を撮る</Text>
    </Pressable>
  );
}

function ThemeErrorState({ onRetry }: { onRetry: () => void }) {
  const { error } = todayThemeMock;

  return (
    <>
      <View
        accessibilityLabel={`${error.title}。${error.savedPostImpact}${error.guidance}`}
        accessibilityLiveRegion="assertive"
        accessibilityRole="alert"
        accessible
        style={styles.stateBlock}
        testID="today-theme-error"
      >
        <Text style={styles.stateLabel}>{error.label}</Text>
        <Text style={styles.stateTitle}>{error.title}</Text>
        <Text style={styles.stateDescription}>{error.savedPostImpact}</Text>
        <Text style={styles.stateGuidance}>{error.guidance}</Text>
      </View>

      <View style={styles.actionBlock}>
        <Pressable
          accessibilityHint={error.retryAccessibilityHint}
          accessibilityLabel={error.retryAccessibilityLabel}
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.primaryAction,
            pressed && styles.primaryActionPressed,
          ]}
          testID="today-theme-retry"
        >
          <Text style={styles.primaryActionLabel}>{error.retryLabel}</Text>
        </Pressable>
      </View>
    </>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: color.todayThemeSurface,
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  context: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  contextText: {
    color: color.textSecondary,
    textAlign: 'center',
    ...type.context,
  },
  themeBlock: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: space.xl,
  },
  themeTitle: {
    color: color.textPrimary,
    flexShrink: 1,
    textAlign: 'center',
    ...type.theme,
  },
  themeDescription: {
    color: color.textSecondary,
    marginTop: space.md,
    maxWidth: 320,
    textAlign: 'center',
    ...type.body,
  },
  stateBlock: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: space.xl,
  },
  stateLabel: {
    color: color.textSecondary,
    marginBottom: space.sm,
    textAlign: 'center',
    ...type.context,
  },
  stateTitle: {
    color: color.textPrimary,
    flexShrink: 1,
    maxWidth: 360,
    textAlign: 'center',
    ...type.stateTitle,
  },
  stateDescription: {
    color: color.textPrimary,
    marginTop: space.md,
    maxWidth: 320,
    textAlign: 'center',
    ...type.body,
  },
  stateGuidance: {
    color: color.textSecondary,
    marginTop: space.sm,
    maxWidth: 320,
    textAlign: 'center',
    ...type.body,
  },
  loadingIndicator: {
    marginBottom: space.lg,
  },
  permissionState: {
    alignItems: 'center',
    paddingBottom: space.md,
    paddingTop: space.sm,
  },
  permissionIndicator: {
    marginBottom: space.md,
  },
  actionBlock: {
    alignItems: 'stretch',
    paddingTop: space.md,
  },
  deadline: {
    color: color.textSecondary,
    marginBottom: space.sm,
    textAlign: 'center',
    ...type.context,
  },
  primaryAction: {
    alignItems: 'center',
    backgroundColor: color.actionPrimary,
    borderRadius: radius.action,
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  primaryActionPressed: {
    backgroundColor: color.actionPressed,
  },
  primaryActionLabel: {
    color: color.onActionPrimary,
    textAlign: 'center',
    ...type.action,
  },
});
