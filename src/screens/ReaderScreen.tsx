import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { readerMock, type ReaderZine } from '../mocks/reader';
import { prototypeTokens } from '../theme/tokens';

type ReaderScreenProps = {
  onBack?: () => void;
  zine?: ReaderZine;
};

export function ReaderScreen({
  onBack = () => undefined,
  zine = readerMock.completedZine,
}: ReaderScreenProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const isCompleted = zine.status === 'completed';
  const hasReadablePages = isCompleted && zine.pages.length > 0;
  const lastPageIndex = Math.max(0, zine.pages.length - 1);
  const isFirstPage = pageIndex === 0;
  const isLastPage = pageIndex === lastPageIndex;
  const currentPage = zine.pages[pageIndex] ?? zine.pages[0];

  const showPreviousPage = () => {
    setPageIndex((currentIndex) => Math.max(0, currentIndex - 1));
  };

  const showNextPage = () => {
    setPageIndex((currentIndex) =>
      Math.min(lastPageIndex, currentIndex + 1),
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.fixedHeader}>
        <Pressable
          accessibilityHint={readerMock.controls.backHint}
          accessibilityLabel={readerMock.controls.backLabel}
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => [
            styles.backAction,
            pressed && styles.actionPressed,
          ]}
          testID="reader-back"
        >
          <Text style={styles.backActionLabel}>Back</Text>
        </Pressable>
      </View>

      <ScrollView
        bounces={false}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {hasReadablePages && currentPage ? (
          <>
            <View style={styles.workInfo} testID="reader-work-info">
              <Text
                accessibilityRole="header"
                style={styles.zineTitle}
                testID="reader-zine-title"
              >
                {zine.title}
              </Text>
              <Text style={styles.completedLabel}>Completed ZINE</Text>
            </View>

            <View
              accessibilityLabel={currentPage.accessibilityLabel}
              accessibilityRole="image"
              accessible
              style={styles.photoPlaceholder}
              testID="reader-photo-placeholder"
            >
              <Text style={styles.photoPlaceholderLabel}>
                {currentPage.placeholderLabel}
              </Text>
            </View>

            <View style={styles.pageControls} testID="reader-page-controls">
              <Pressable
                accessibilityHint={
                  isFirstPage
                    ? readerMock.controls.previousDisabledHint
                    : readerMock.controls.previousHint
                }
                accessibilityLabel={readerMock.controls.previousLabel}
                accessibilityRole="button"
                accessibilityState={{ disabled: isFirstPage }}
                disabled={isFirstPage}
                onPress={showPreviousPage}
                style={({ pressed }) => [
                  styles.pageAction,
                  isFirstPage && styles.pageActionDisabled,
                  pressed && !isFirstPage && styles.actionPressed,
                ]}
                testID="reader-previous-page"
              >
                <Text style={styles.pageActionLabel}>Previous</Text>
              </Pressable>

              <Pressable
                accessibilityHint={
                  isLastPage
                    ? readerMock.controls.nextDisabledHint
                    : readerMock.controls.nextHint
                }
                accessibilityLabel={readerMock.controls.nextLabel}
                accessibilityRole="button"
                accessibilityState={{ disabled: isLastPage }}
                disabled={isLastPage}
                onPress={showNextPage}
                style={({ pressed }) => [
                  styles.pageAction,
                  isLastPage && styles.pageActionDisabled,
                  pressed && !isLastPage && styles.actionPressed,
                ]}
                testID="reader-next-page"
              >
                <Text style={styles.pageActionLabel}>Next</Text>
              </Pressable>
            </View>

            {isFirstPage || isLastPage ? (
              <Text accessibilityLiveRegion="polite" style={styles.boundaryNotice}>
                {isFirstPage
                  ? readerMock.controls.firstPageNotice
                  : readerMock.controls.lastPageNotice}
              </Text>
            ) : null}
          </>
        ) : (
          <View
            accessibilityLabel={`${readerMock.unavailable.title}。${readerMock.unavailable.description}`}
            accessibilityRole="alert"
            accessible
            style={styles.unavailable}
            testID="reader-unavailable"
          >
            <Text accessibilityRole="header" style={styles.unavailableTitle}>
              {readerMock.unavailable.title}
            </Text>
            <Text style={styles.unavailableDescription}>
              {readerMock.unavailable.description}
            </Text>
          </View>
        )}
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
  fixedHeader: {
    alignItems: 'flex-start',
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  backAction: {
    alignItems: 'center',
    borderRadius: radius.action,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  backActionLabel: {
    color: color.textPrimary,
    ...type.action,
  },
  content: {
    flexGrow: 1,
    paddingBottom: space.xl,
    paddingHorizontal: space.lg,
  },
  workInfo: {
    alignItems: 'center',
    paddingBottom: space.lg,
    paddingTop: space.md,
  },
  zineTitle: {
    color: color.textPrimary,
    flexShrink: 1,
    textAlign: 'center',
    ...type.stateTitle,
  },
  completedLabel: {
    color: color.textSecondary,
    marginTop: space.sm,
    textAlign: 'center',
    ...type.context,
  },
  photoPlaceholder: {
    alignItems: 'center',
    backgroundColor: color.onActionPrimary,
    borderRadius: radius.action,
    justifyContent: 'center',
    minHeight: 320,
    padding: space.lg,
  },
  photoPlaceholderLabel: {
    color: color.textSecondary,
    textAlign: 'center',
    ...type.body,
  },
  pageControls: {
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'space-between',
    paddingTop: space.lg,
  },
  pageAction: {
    alignItems: 'center',
    backgroundColor: color.actionPrimary,
    borderRadius: radius.action,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  pageActionDisabled: {
    backgroundColor: color.textSecondary,
  },
  actionPressed: {
    backgroundColor: color.actionPressed,
  },
  pageActionLabel: {
    color: color.onActionPrimary,
    textAlign: 'center',
    ...type.action,
  },
  boundaryNotice: {
    color: color.textSecondary,
    marginTop: space.sm,
    textAlign: 'center',
    ...type.body,
  },
  unavailable: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: space.xl,
  },
  unavailableTitle: {
    color: color.textPrimary,
    flexShrink: 1,
    textAlign: 'center',
    ...type.stateTitle,
  },
  unavailableDescription: {
    color: color.textSecondary,
    marginTop: space.md,
    maxWidth: 340,
    textAlign: 'center',
    ...type.body,
  },
});
