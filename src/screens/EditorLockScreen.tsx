import { StatusBar } from 'expo-status-bar';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  editorScreenStateMock,
  editorMock,
  type EditorLockPage,
  type EditorLockStatus,
  type EditorScreenStatus,
} from '../mocks/editor';
import { deriveCurrentPageLock } from '../editor/currentPageLock';
import {
  doodleMock,
} from '../mocks/doodle';
import {
  createLocalDoodleHistoryState,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import type { DoodleStroke } from '../doodle/strokeSchema';
import type { BundledStickerPlacement } from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import { DoodleTool } from './DoodleTool';

type EditorLockScreenProps = {
  doodleHistory?: LocalDoodleHistoryState;
  onDoodleAcknowledgeSave?: () => void;
  onDoodleAdoptLatest?: () => void;
  onDoodleClearLayer?: () => void;
  onDoodleCompleteStroke?: (stroke: DoodleStroke) => void;
  onDoodleDiscardLocalChanges?: () => void;
  onDoodleEndDrawing?: () => void;
  onDoodlePreviewLockLoss?: () => void;
  onDoodlePreviewFailure?: () => void;
  onDoodlePreviewStaleAcknowledgement?: () => void;
  onDoodleRedo?: () => void;
  onDoodleRecoverLock?: () => void;
  onDoodleRetryConflict?: () => void;
  onDoodleRetryFailure?: () => void;
  onDoodleSave?: () => void;
  onDoodleStartDrawing?: () => void;
  onDoodleUndo?: () => void;
  onPlaceBundledSticker?: (placement: BundledStickerPlacement) => void;
  onMoveBundledSticker?: (placementId: string, direction: 'up' | 'down' | 'left' | 'right') => void;
  onScaleBundledSticker?: (placementId: string, direction: 'smaller' | 'larger') => void;
  onRotateBundledSticker?: (placementId: string, direction: 'left' | 'right') => void;
  onMoveBundledStickerZOrder?: (placementId: string, direction: 'backward' | 'forward') => void;
  onRemoveBundledSticker?: (placementId: string) => void;
  onRetry?: () => void;
  screenStatus?: EditorScreenStatus;
};

export function EditorLockScreen({
  doodleHistory,
  onDoodleAcknowledgeSave,
  onDoodleAdoptLatest,
  onDoodleClearLayer,
  onDoodleCompleteStroke,
  onDoodleDiscardLocalChanges,
  onDoodleEndDrawing,
  onDoodlePreviewLockLoss,
  onDoodlePreviewFailure,
  onDoodlePreviewStaleAcknowledgement,
  onDoodleRedo,
  onDoodleRecoverLock,
  onDoodleRetryConflict,
  onDoodleRetryFailure,
  onDoodleSave,
  onDoodleStartDrawing,
  onDoodleUndo,
  onPlaceBundledSticker,
  onMoveBundledSticker,
  onScaleBundledSticker,
  onRotateBundledSticker,
  onMoveBundledStickerZOrder,
  onRemoveBundledSticker,
  onRetry,
  screenStatus = editorScreenStateMock.initialStatus,
}: EditorLockScreenProps) {
  const localDoodleHistory =
    doodleHistory ??
    createLocalDoodleHistoryState({ snapshot: doodleMock.initialSnapshot });
  if (screenStatus === 'loading') {
    return <EditorLoadingState />;
  }

  if (screenStatus === 'error' || screenStatus === 'retrying') {
    return (
      <EditorErrorState
        isRetrying={screenStatus === 'retrying'}
        onRetry={onRetry}
      />
    );
  }

  const mockCurrentPage = editorMock.pages.find(
    (page) => page.id === editorMock.currentPageId,
  );
  // The lock shown for the current Page follows the same access state that gates Doodle editing.
  const currentPage = mockCurrentPage
    ? deriveCurrentPageLock(
        mockCurrentPage,
        editorMock.pages,
        localDoodleHistory.access,
      )
    : undefined;
  const pages = editorMock.pages.map((page) =>
    currentPage && page.id === currentPage.id ? currentPage : page,
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        contentContainerStyle={styles.content}
        scrollEnabled={localDoodleHistory.state !== 'drawing'}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading} testID="editor-lock-heading">
          <Text accessibilityRole="header" style={styles.title}>
            {editorMock.title}
          </Text>
          <Text style={styles.subhead}>local mock preview</Text>
        </View>

        {currentPage ? (
          <View
            style={styles.currentPage}
            testID="editor-current-page"
          >
            <View
              accessibilityLabel={
                currentPage === mockCurrentPage
                  ? editorMock.currentPageDescription
                  : currentPage.lockAccessibilityLabel
              }
              accessibilityRole="summary"
              accessible
            >
            <Text style={styles.sectionLabel}>現在Page</Text>
            <Text style={styles.currentPageLabel}>{currentPage.pageLabel}</Text>
            <LockBadge page={currentPage} />
            {currentPage.remainingTimeLabel ? (
              <Text style={styles.remainingTime}>
                {currentPage.remainingTimeLabel}
              </Text>
            ) : null}
            <ReadOnlyDescription page={currentPage} />
            </View>
            <DoodleTool
              history={localDoodleHistory}
              onAcknowledgeSave={onDoodleAcknowledgeSave}
              onAdoptLatest={onDoodleAdoptLatest}
              onClearLayer={onDoodleClearLayer}
              onCompleteStroke={onDoodleCompleteStroke}
              onDiscardLocalChanges={onDoodleDiscardLocalChanges}
              onEndDrawing={onDoodleEndDrawing}
              onPreviewLockLoss={onDoodlePreviewLockLoss}
              onPreviewFailure={onDoodlePreviewFailure}
              onPreviewStaleAcknowledgement={onDoodlePreviewStaleAcknowledgement}
              onRedo={onDoodleRedo}
              onRecoverLock={onDoodleRecoverLock}
              onRetryConflict={onDoodleRetryConflict}
              onRetryFailure={onDoodleRetryFailure}
              onSave={onDoodleSave}
              onStartDrawing={onDoodleStartDrawing}
              onUndo={onDoodleUndo}
              onPlaceBundledSticker={onPlaceBundledSticker}
              onMoveBundledSticker={onMoveBundledSticker}
              onScaleBundledSticker={onScaleBundledSticker}
              onRotateBundledSticker={onRotateBundledSticker}
              onMoveBundledStickerZOrder={onMoveBundledStickerZOrder}
              onRemoveBundledSticker={onRemoveBundledSticker}
            />
          </View>
        ) : null}

        <View style={styles.pageList} testID="editor-page-list">
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Page一覧
          </Text>
          {pages.map((page) => (
            <View key={page.id} style={styles.pageRow} testID={`editor-page-${page.lockStatus}`}>
              <Text style={styles.pageLabel}>{page.pageLabel}</Text>
              <LockBadge page={page} />
              {page.memberName ? (
                <Text style={styles.memberName}>編集中: {page.memberName}</Text>
              ) : null}
              {page.remainingTimeLabel ? (
                <Text style={styles.remainingTime}>{page.remainingTimeLabel}</Text>
              ) : null}
              <ReadOnlyDescription page={page} />
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function EditorLoadingState() {
  return (
    <SafeAreaView style={styles.safeArea} testID="editor-loading">
      <StatusBar style="dark" />
      <View
        accessibilityLabel={editorScreenStateMock.loading.accessibilityLabel}
        accessibilityRole="progressbar"
        accessible
        style={styles.stateContainer}
      >
        <Text style={styles.stateTitle}>{editorScreenStateMock.loading.label}</Text>
      </View>
    </SafeAreaView>
  );
}

function EditorErrorState({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry?: () => void;
}) {
  const error = editorScreenStateMock.error;
  const label = isRetrying ? error.retryingLabel : error.label;

  return (
    <SafeAreaView style={styles.safeArea} testID={isRetrying ? 'editor-retrying' : 'editor-error'}>
      <StatusBar style="dark" />
      <View style={styles.stateContainer}>
        <View
          accessibilityLabel={isRetrying ? error.retryingAccessibilityLabel : error.accessibilityLabel}
          accessibilityLiveRegion="polite"
          accessibilityRole={isRetrying ? 'progressbar' : 'alert'}
          accessible
        >
          <Text style={styles.stateTitle}>{label}</Text>
          {!isRetrying ? <Text style={styles.stateDescription}>{error.description}</Text> : null}
        </View>
        <Pressable
          accessibilityHint={error.retryAccessibilityHint}
          accessibilityLabel={error.retryAccessibilityLabel}
          accessibilityRole="button"
          accessibilityState={{ disabled: isRetrying }}
          disabled={isRetrying}
          onPress={onRetry}
          style={[styles.retryButton, isRetrying ? styles.retryButtonDisabled : null]}
          testID="editor-retry"
        >
          <Text style={styles.retryButtonLabel}>Retry</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function LockBadge({ page }: { page: EditorLockPage }) {
  return (
    <View
      accessibilityLabel={page.lockAccessibilityLabel}
      accessibilityRole="text"
      accessible
      style={[styles.lockBadge, lockBadgeStyles[page.lockStatus]]}
      testID={`editor-lock-badge-${page.lockStatus}`}
    >
      <Text style={styles.lockBadgeLabel}>{page.lockLabel}</Text>
    </View>
  );
}

function ReadOnlyDescription({ page }: { page: EditorLockPage }) {
  return <Text style={styles.readOnlyDescription}>{page.readOnlyDescription}</Text>;
}

const { color, radius, space, type } = prototypeTokens;

const lockBadgeStyles: Record<EditorLockStatus, object> = {
  free: { backgroundColor: color.onActionPrimary },
  mine: { backgroundColor: color.onActionPrimary },
  other: { backgroundColor: color.onActionPrimary },
  expired: { backgroundColor: color.onActionPrimary },
  completed: { backgroundColor: color.onActionPrimary },
};

const styles = StyleSheet.create({
  safeArea: { backgroundColor: color.todayThemeSurface, flex: 1 },
  content: { paddingBottom: space.xl, paddingHorizontal: space.lg },
  heading: { paddingBottom: space.lg, paddingTop: space.lg },
  title: { color: color.textPrimary, flexShrink: 1, ...type.theme },
  subhead: { color: color.textSecondary, marginTop: space.xs, ...type.context },
  currentPage: { backgroundColor: color.onActionPrimary, borderRadius: radius.action, marginBottom: space.xl, padding: space.md },
  sectionLabel: { color: color.textSecondary, ...type.context },
  currentPageLabel: { color: color.textPrimary, marginTop: space.xs, ...type.stateTitle },
  sectionTitle: { color: color.textPrimary, marginBottom: space.sm, ...type.stateTitle },
  pageList: { paddingBottom: space.lg },
  pageRow: { borderTopColor: color.textSecondary, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: space.md },
  pageLabel: { color: color.textPrimary, ...type.body },
  lockBadge: { alignSelf: 'flex-start', borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: 1, marginTop: space.sm, paddingHorizontal: space.sm, paddingVertical: space.xs },
  lockBadgeLabel: { color: color.textPrimary, ...type.context },
  memberName: { color: color.textPrimary, marginTop: space.sm, ...type.body },
  remainingTime: { color: color.textSecondary, marginTop: space.sm, ...type.context },
  readOnlyDescription: { color: color.textSecondary, marginTop: space.sm, ...type.body },
  stateContainer: { flex: 1, justifyContent: 'center', paddingHorizontal: space.lg, paddingVertical: space.xl },
  stateTitle: { color: color.textPrimary, ...type.stateTitle },
  stateDescription: { color: color.textSecondary, marginTop: space.sm, ...type.body },
  retryButton: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: color.textPrimary, borderRadius: radius.action, justifyContent: 'center', marginTop: space.lg, minHeight: 48, paddingHorizontal: space.lg },
  retryButtonDisabled: { opacity: 0.5 },
  retryButtonLabel: { color: color.onActionPrimary, ...type.body },
});
