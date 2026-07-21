import { StatusBar } from 'expo-status-bar';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { todayPrePostMock } from '../mocks/today';
import { prototypeTokens } from '../theme/tokens';

type TodayPrePostScreenProps = {
  onCameraPress?: () => void;
};

export function TodayPrePostScreen({
  onCameraPress = () => undefined,
}: TodayPrePostScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          accessibilityLabel={`${todayPrePostMock.groupName}、${todayPrePostMock.dayLabel}`}
          accessibilityRole="summary"
          accessible
          style={styles.context}
        >
          <Text style={styles.contextText}>
            {todayPrePostMock.groupName}・{todayPrePostMock.dayLabel}
          </Text>
        </View>

        <View style={styles.themeBlock}>
          <Text accessibilityRole="header" style={styles.themeTitle}>
            {todayPrePostMock.themeTitle}
          </Text>
          <Text style={styles.themeDescription}>
            {todayPrePostMock.themeDescription}
          </Text>
        </View>

        <View style={styles.actionBlock}>
          <Text style={styles.deadline}>{todayPrePostMock.deadlineLabel}</Text>
          <Pressable
            accessibilityHint="このモックではカメラは開きません"
            accessibilityLabel="今日のテーマの写真を撮る"
            accessibilityRole="button"
            onPress={onCameraPress}
            style={({ pressed }) => [
              styles.cameraAction,
              pressed && styles.cameraActionPressed,
            ]}
            testID="today-camera-action"
          >
            <Text style={styles.cameraActionLabel}>写真を撮る</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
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
  cameraAction: {
    alignItems: 'center',
    backgroundColor: color.actionPrimary,
    borderRadius: radius.action,
    justifyContent: 'center',
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  cameraActionPressed: {
    backgroundColor: color.actionPressed,
  },
  cameraActionLabel: {
    color: color.onActionPrimary,
    textAlign: 'center',
    ...type.action,
  },
});
