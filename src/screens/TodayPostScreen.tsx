import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  todayPostMock,
  todayPrePostMock,
  type TodayGroupProgressStatus,
} from '../mocks/today';
import { prototypeTokens } from '../theme/tokens';

type TodayPostScreenProps = {
  groupProgressStatus: TodayGroupProgressStatus;
  isOtherAvailable: boolean;
};

type LocalActionNotice = 'other' | 'secondaryAction' | undefined;

export function TodayPostScreen({
  groupProgressStatus,
  isOtherAvailable,
}: TodayPostScreenProps) {
  const [localActionNotice, setLocalActionNotice] =
    useState<LocalActionNotice>();
  const progress = todayPostMock.groupProgress[groupProgressStatus];

  return (
    <View style={styles.screen} testID="today-post-completed">
      <View style={styles.ownPost} testID="today-own-theme-post">
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {todayPostMock.postLabel}
        </Text>
        <Text style={styles.postStatus}>{todayPostMock.postStatusLabel}</Text>
        <Text style={styles.postTheme}>{todayPrePostMock.themeTitle}</Text>
      </View>

      <View
        accessibilityLabel={todayPostMock.thumbnailAccessibilityLabel}
        accessibilityRole="image"
        accessible
        style={styles.thumbnailPlaceholder}
        testID="today-photo-placeholder"
      >
        <Text style={styles.thumbnailPlaceholderLabel}>
          {todayPostMock.thumbnailPlaceholderLabel}
        </Text>
      </View>

      <View
        accessibilityLabel={`Group progress。${progress.stateLabel}。${progress.summary}`}
        accessibilityRole="summary"
        accessible
        style={styles.progressBlock}
        testID={`today-group-progress-${groupProgressStatus}`}
      >
        <Text style={styles.sectionLabel}>Group progress</Text>
        <Text style={styles.progressTitle}>{progress.stateLabel}</Text>
        <Text style={styles.progressSummary}>{progress.summary}</Text>
      </View>

      <OtherAvailability
        isAvailable={isOtherAvailable}
        onPress={() => setLocalActionNotice('other')}
      />

      <Pressable
        accessibilityHint={todayPostMock.secondaryAction.accessibilityHint}
        accessibilityLabel={todayPostMock.secondaryAction.accessibilityLabel}
        accessibilityRole="button"
        onPress={() => setLocalActionNotice('secondaryAction')}
        style={({ pressed }) => [
          styles.secondaryAction,
          pressed && styles.secondaryActionPressed,
        ]}
        testID="today-secondary-camera-action"
      >
        <Text style={styles.secondaryActionLabel}>
          {todayPostMock.secondaryAction.label}
        </Text>
      </Pressable>

      {localActionNotice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={styles.localNotice}
          testID="today-local-action-notice"
        >
          {todayPostMock.notices[localActionNotice]}
        </Text>
      ) : null}
    </View>
  );
}

function OtherAvailability({
  isAvailable,
  onPress,
}: {
  isAvailable: boolean;
  onPress: () => void;
}) {
  const { other } = todayPostMock;

  return (
    <View style={styles.otherBlock} testID="today-other-availability">
      <Text style={styles.sectionLabel}>Other</Text>
      <Text style={styles.otherTitle}>
        {isAvailable ? other.availableLabel : other.lockedLabel}
      </Text>
      <Text style={styles.otherDescription}>
        {isAvailable ? other.availableDescription : other.lockedDescription}
      </Text>
      {isAvailable ? (
        <Pressable
          accessibilityHint={other.accessibilityHint}
          accessibilityLabel={other.actionLabel}
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [
            styles.otherAction,
            pressed && styles.secondaryActionPressed,
          ]}
          testID="today-other-action"
        >
          <Text style={styles.otherActionLabel}>{other.actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  screen: {
    paddingBottom: space.lg,
    paddingTop: space.md,
  },
  ownPost: {
    alignItems: 'center',
    marginBottom: space.md,
  },
  sectionTitle: {
    color: color.textPrimary,
    textAlign: 'center',
    ...type.stateTitle,
  },
  postStatus: {
    color: color.textSecondary,
    marginTop: space.xs,
    textAlign: 'center',
    ...type.context,
  },
  postTheme: {
    color: color.textPrimary,
    marginTop: space.sm,
    textAlign: 'center',
    ...type.body,
  },
  thumbnailPlaceholder: {
    alignItems: 'center',
    alignSelf: 'center',
    aspectRatio: 4 / 3,
    backgroundColor: color.textSecondary,
    borderRadius: radius.action,
    justifyContent: 'center',
    maxWidth: 360,
    width: '100%',
  },
  thumbnailPlaceholderLabel: {
    color: color.onActionPrimary,
    textAlign: 'center',
    ...type.body,
  },
  progressBlock: {
    alignItems: 'center',
    paddingVertical: space.lg,
  },
  sectionLabel: {
    color: color.textSecondary,
    marginBottom: space.xs,
    textAlign: 'center',
    ...type.context,
  },
  progressTitle: {
    color: color.textPrimary,
    textAlign: 'center',
    ...type.body,
  },
  progressSummary: {
    color: color.textSecondary,
    marginTop: space.xs,
    textAlign: 'center',
    ...type.context,
  },
  otherBlock: {
    alignItems: 'stretch',
    paddingBottom: space.md,
  },
  otherTitle: {
    color: color.textPrimary,
    textAlign: 'center',
    ...type.body,
  },
  otherDescription: {
    color: color.textSecondary,
    marginTop: space.xs,
    textAlign: 'center',
    ...type.context,
  },
  otherAction: {
    alignItems: 'center',
    borderColor: color.actionPrimary,
    borderRadius: radius.action,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: space.md,
    minHeight: 48,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  otherActionLabel: {
    color: color.actionPrimary,
    textAlign: 'center',
    ...type.action,
  },
  secondaryAction: {
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  secondaryActionPressed: {
    opacity: 0.65,
  },
  secondaryActionLabel: {
    color: color.textSecondary,
    textAlign: 'center',
    ...type.body,
  },
  localNotice: {
    color: color.textSecondary,
    marginTop: space.sm,
    textAlign: 'center',
    ...type.context,
  },
});
