import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { DemoPageCanvas, StickerPreview } from '../demo/DemoPageCanvas';
import { stickerDisplayNames } from '../stickers/stickerGraphics';
import { Chip, FadeInView, PressableScale, ProgressBar, ProgressSegments, ui } from '../ui/kit';
import {
  DemoButton,
  DemoIconButton,
  DemoNotice,
  demoColor,
  demoStyles,
  fittedCanvasWidth,
} from '../demo/demoUi';
import { createLocalDoodleStrokeId, type DoodlePoint, type InkColor } from '../doodle/strokeSchema';
import {
  createLocalDoodleHistoryState,
  reduceLocalDoodleHistory,
  type LocalDoodleHistoryAction,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import {
  designStyles,
  pageDesignLimits,
  type DesignStyle,
  type PageDesign,
} from '../stickers/pageDesign';
import {
  cleanHandText,
  createLocalBundledStickerPlacementId,
  createPageDecorationSnapshot,
  findBundledStickerDefinition,
  handTextMaxLength,
  handTextStickerId,
  isInkedSticker,
  provisionalStickerPlacement,
  stickerTrayIds,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema';
import { prototypeTokens } from '../theme/tokens';
import type { GroupApi } from './groupApi';
import { loadZineBundle, pagePhotoPaths } from './groupData';
import type { GroupZinePage, PageLockResult, SavePageResult } from './groupApiMapping';
import {
  canEditPage,
  errorMessage,
  initialEditorSyncState,
  reduceEditorSync,
  resolveRetryAfterUnknownSave,
  summarizeApprovals,
} from './groupLogic';
import type { GroupScreenContext } from './GroupScreens';
import {
  ErrorView,
  LiveStatus,
  LoadingView,
  PhotoPlaceholder,
  errorCodeOf,
  groupStyles,
  useLiveData,
} from './groupUi';
import { buildPageDesign, zineStyleNames } from './zineStyles';

const pollIntervalMs = 10_000;
const heartbeatIntervalMs = 20_000;
// Changes are sent after a short pause so a stroke in progress is not split.
const saveDelayMs = 700;


function createEditorSessionId() {
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// Saves and lock releases still running for pages that were just left.
const pendingPageExits = new Map<string, Promise<void>>();

// Exits of one page are waited for together, so a later visit never takes the
// lock while an earlier visit can still release it.
function trackPageExit(pageId: string, exit: Promise<void>) {
  const earlier = pendingPageExits.get(pageId) ?? Promise.resolve();
  const all = Promise.all([earlier, exit]).then(() => undefined);
  pendingPageExits.set(pageId, all);
  void all.then(() => {
    if (pendingPageExits.get(pageId) === all) pendingPageExits.delete(pageId);
  });
}

function ignoreFailure() {
  // A lock that cannot be released simply expires after its short lease.
}

type DesignJob = {
  // The design the Page should have, given what the Server holds now.
  make: (current: PageDecorationSnapshot) => PageDesign | undefined;
  pageId: string;
};
type DesignOutcome = 'busy' | 'failed' | 'saved';

// Changes the design of one Page that is not open in the Editor: takes the
// Page, saves, and gives it back. Lines and Stickers are left as they are.
async function saveDesign(api: GroupApi, job: DesignJob): Promise<DesignOutcome> {
  try {
    await (pendingPageExits.get(job.pageId) ?? Promise.resolve());
    const lock = await api.acquirePageLock(job.pageId);
    if (!lock.acquired || lock.zineStatus !== 'editing') return 'busy';
    try {
      const design = job.make(lock.decoration);
      // Nothing to change: no save, so no approval is taken back for it.
      if (JSON.stringify(design) === JSON.stringify(lock.decoration.design)) return 'saved';
      const next = createPageDecorationSnapshot({
        bundledStickerPlacements: lock.decoration.bundledStickerPlacements,
        design,
        doodleLayer: lock.decoration.doodleLayer,
      });
      if (!next) return 'failed';
      const result = await api.savePage(job.pageId, lock.revision, next);
      return result.saved ? 'saved' : 'busy';
    } finally {
      await api.releasePageLock(job.pageId).catch(ignoreFailure);
    }
  } catch {
    return 'failed';
  }
}

function designResultMessage(outcomes: readonly DesignOutcome[]) {
  const failed = outcomes.filter((outcome) => outcome === 'failed').length;
  const busy = outcomes.filter((outcome) => outcome === 'busy').length;
  if (failed > 0) {
    return 'スタイルを変えられませんでした。少し時間をおいて、もう一度ためしてください。';
  }
  if (busy > 0) {
    return `${busy}ページは、ほかのメンバーが編集中のため変えられませんでした。あとでもう一度ためしてください。`;
  }
  return 'スタイルを変えました。';
}

// ---------------------------------------------------------------------------
// One page: lock, local history, saving
// ---------------------------------------------------------------------------

type SessionView = {
  confirmed: PageDecorationSnapshot; // last snapshot the server accepted
  history: LocalDoodleHistoryState;
};

type PageSessionProps = {
  api: GroupApi;
  footer: ReactNode;
  header: ReactNode;
  onOpenReader: () => void;
  onReload: () => void;
  onSaved: () => void;
  onUnsavedChange: (unsaved: boolean) => void;
  onZineChanged: () => void;
  page: GroupZinePage;
  pageLabel: string;
  photoUrl: string | undefined;
};

function PageSession({
  api,
  footer,
  header,
  onOpenReader,
  onReload,
  onSaved,
  onUnsavedChange,
  onZineChanged,
  page,
  pageLabel,
  photoUrl,
}: PageSessionProps) {
  const pageId = page.id;
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [sync, dispatchSync] = useReducer(reduceEditorSync, initialEditorSyncState);
  const [view, setView] = useState<SessionView | undefined>();
  const viewRef = useRef<SessionView | undefined>(undefined);
  // Latest sync state and in-flight save, read when the page is left.
  const syncRef = useRef(sync);
  const inFlightRef = useRef<
    { promise: Promise<SavePageResult | undefined>; snapshot: PageDecorationSnapshot } | undefined
  >(undefined);
  const onSavedRef = useRef(onSaved);
  useEffect(() => {
    syncRef.current = sync;
    onSavedRef.current = onSaved;
  });
  // The snapshot the Server refused as too large, until the Member changes it.
  const [rejected, setRejected] = useState<PageDecorationSnapshot | undefined>();
  const mountedRef = useRef(true);
  const sequenceRef = useRef(0);
  // Unique per editing session so stroke and placement ids never collide with
  // ones another session already saved.
  const [sessionId] = useState(createEditorSessionId);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string | undefined>();
  // The ink chosen in this visit; until then, the Page's own.
  const [inkChoice, setInkChoice] = useState<InkColor | undefined>();
  // Handwritten words being typed, before they are placed.
  const [wordsDraft, setWordsDraft] = useState<string | undefined>();
  const [retrying, setRetrying] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

  const canEdit = canEditPage(sync);
  const history = view?.history;
  const unsaved = view !== undefined && view.history.present !== view.confirmed;
  // While editable, "dirty" can outlive a change that was undone before it
  // was sent; only the snapshots decide then.
  const hasUnsaved = unsaved || (sync.dirty && !canEdit);
  const drawing = canEdit && history?.state === 'drawing';
  // Unsaved local work stays visible; otherwise show what the Server has.
  const snapshot: PageDecorationSnapshot =
    view && (canEdit || hasUnsaved) ? view.history.present : page.decoration;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const commitView = useCallback((next: SessionView) => {
    viewRef.current = next;
    setView(next);
  }, []);

  // Takes a fresh lock result. Local changes that were never saved are kept
  // (the sync rules decide whether they may still be saved); otherwise the
  // page restarts from what the server returned.
  const applyAcquire = useCallback(
    (result: PageLockResult) => {
      const current = viewRef.current;
      if (current && current.history.present !== current.confirmed) {
        commitView({
          ...current,
          history: reduceLocalDoodleHistory(current.history, { type: 'finish-drawing' }),
        });
      } else if (result.acquired && result.zineStatus === 'editing') {
        const next = createLocalDoodleHistoryState({ snapshot: result.decoration });
        commitView({ confirmed: next.present, history: next });
      }
      dispatchSync({ result, type: 'lock-result' });
    },
    [commitView],
  );

  // Take the page lock on entry; give it back on exit.
  useEffect(() => {
    let cancelled = false;
    // Coming straight back to a page: let the earlier visit finish saving and
    // releasing first, so its release cannot undo the lock taken here.
    (pendingPageExits.get(pageId) ?? Promise.resolve())
      .then(() => (cancelled ? undefined : api.acquirePageLock(pageId)))
      .then(
        (result) => {
          if (!result) return;
          if (cancelled) {
            trackPageExit(pageId, api.releasePageLock(pageId).catch(ignoreFailure));
            return;
          }
          applyAcquire(result);
        },
        () => {
          if (!cancelled) dispatchSync({ type: 'request-failed' });
        },
      );
    return () => {
      cancelled = true;
      const track = (exit: Promise<void>) => trackPageExit(pageId, exit);
      const release = () => api.releasePageLock(pageId).catch(ignoreFailure);
      // A change made just before leaving has not been sent yet (saves wait a
      // moment to batch). Send it first, then give the lock back.
      const current = viewRef.current;
      const leaving = syncRef.current;
      const pending =
        current && canEditPage(leaving) && current.history.present !== current.confirmed
          ? current.history.present
          : undefined;
      if (!pending) {
        track(release());
        return;
      }
      const inFlight = inFlightRef.current;
      track(
        (inFlight ? inFlight.promise : Promise.resolve(undefined))
          .then((previous) => {
            if (inFlight && inFlight.snapshot === pending) return undefined;
            if (previous && !previous.saved) return undefined;
            return api.savePage(pageId, previous ? previous.revision : leaving.revision, pending);
          })
          .then((result) => {
            // The parent outlives this page: let it count the save as ours.
            if (result?.saved) onSavedRef.current();
          })
          .catch(ignoreFailure)
          .then(release),
      );
    };
  }, [api, applyAcquire, pageId]);

  // Heartbeat while the lock is held.
  useEffect(() => {
    if (!canEdit) return;
    let cancelled = false;
    const beat = () => {
      api.acquirePageLock(pageId).then(
        (result) => {
          if (!cancelled) dispatchSync({ result, type: 'lock-result' });
        },
        () => {
          if (!cancelled) dispatchSync({ type: 'request-failed' });
        },
      );
    };
    const timer = setInterval(beat, heartbeatIntervalMs);
    // Timers stop while a phone has the page in the background, so the lock
    // is renewed as soon as the page is looked at again.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') beat();
    };
    // Closing the tab or leaving the browser gives the Page back at once
    // instead of holding it until the lease runs out. Coming back renews it.
    const handlePageHide = () => {
      api.releasePageLock(pageId).catch(ignoreFailure);
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', handlePageHide);
    }
    return () => {
      cancelled = true;
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('pagehide', handlePageHide);
      }
    };
  }, [api, canEdit, pageId]);

  // At most one save is in flight. Changes made meanwhile are sent afterwards,
  // using the newest snapshot and the revision the server just returned.
  useEffect(() => {
    if (
      !canEdit ||
      sync.saving ||
      !view ||
      view.history.present === view.confirmed ||
      view.history.present === rejected
    ) {
      return;
    }
    const snapshot = view.history.present;
    const revision = sync.revision;
    const timer = setTimeout(() => {
      dispatchSync({ type: 'save-started' });
      const request = api.savePage(pageId, revision, snapshot);
      const settled = request.then(
        (result): SavePageResult | undefined => result,
        () => undefined,
      );
      const entry = { promise: settled, snapshot };
      inFlightRef.current = entry;
      void settled.then(() => {
        if (inFlightRef.current === entry) inFlightRef.current = undefined;
      });
      request.then(
        (result) => {
          if (!mountedRef.current) return;
          const current = viewRef.current;
          if (result.saved && current) {
            commitView({ ...current, confirmed: snapshot });
            setSavedOnce(true);
            onSaved();
          }
          dispatchSync({ result, type: 'save-result' });
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          const code = errorCodeOf(error);
          if (code === 'LIMIT_REACHED' || code === 'INVALID_INPUT') {
            setRejected(snapshot);
            dispatchSync({ type: 'save-rejected' });
          } else {
            dispatchSync({ type: 'request-failed' });
          }
        },
      );
    }, saveDelayMs);
    return () => clearTimeout(timer);
  }, [api, canEdit, commitView, onSaved, pageId, rejected, sync.revision, sync.saving, view]);

  useEffect(() => {
    onUnsavedChange(sync.saving || hasUnsaved);
  }, [hasUnsaved, onUnsavedChange, sync.saving]);

  // The lock answer can report completion before the ZINE list is polled
  // again; ask for fresh data so the Reader opens right away.
  const completedHere = sync.mode === 'read-only' && sync.reason === 'completed';
  useEffect(() => {
    if (completedHere) onZineChanged();
  }, [completedHere, onZineChanged]);

  useEffect(
    () => () => {
      onUnsavedChange(false);
    },
    [onUnsavedChange],
  );

  const applyActions = (actions: readonly LocalDoodleHistoryAction[]) => {
    const current = viewRef.current;
    if (!current || !canEdit) return;
    const next = actions.reduce(reduceLocalDoodleHistory, current.history);
    if (next === current.history) return;
    commitView({ ...current, history: next });
    if (next.present !== current.history.present) dispatchSync({ type: 'local-change' });
  };

  // Layer operations need the idle state; keep the pen on afterwards if it was on.
  const applyIdle = (action: LocalDoodleHistoryAction) => {
    applyActions(
      history?.state === 'drawing'
        ? [{ type: 'finish-drawing' }, action, { type: 'start-drawing' }]
        : [action],
    );
  };

  const handleCompleteStroke = (points: readonly DoodlePoint[]) => {
    const present = viewRef.current?.history.present;
    if (!present) return;
    const strokeId = createLocalDoodleStrokeId(sessionId, sequenceRef.current);
    if (!strokeId) return;
    sequenceRef.current += 1;
    const createdOrder = present.doodleLayer.strokes.reduce(
      (highest, stroke) => Math.max(highest, stroke.createdOrder + 1),
      0,
    );
    applyActions([{ stroke: { createdOrder, ink, points, strokeId }, type: 'complete-stroke' }]);
  };

  const handlePlaceSticker = (stickerId: string, text?: string) => {
    const present = viewRef.current?.history.present;
    if (!present) return;
    const placementId = createLocalBundledStickerPlacementId(sessionId, sequenceRef.current);
    if (!placementId) return;
    sequenceRef.current += 1;
    // Stickers are arranged with the pen off so taps select instead of drawing.
    applyActions([
      { type: 'finish-drawing' },
      {
        placement: {
          ...(isInkedSticker(stickerId) ? { ink } : {}),
          placementId,
          rotationDegrees: 0,
          scale: provisionalStickerPlacement.initialScale,
          stickerId,
          ...(text === undefined ? {} : { text }),
          // Each new Sticker lands a little further along so none hides another.
          x: provisionalStickerPlacement.initialX + (((present.bundledStickerPlacements.length + 2) % 5) - 2) * 0.07,
          y: provisionalStickerPlacement.initialY + (((present.bundledStickerPlacements.length + 1) % 3) - 1) * 0.07,
          zOrder: present.bundledStickerPlacements.length,
        },
        type: 'place-bundled-sticker',
      },
    ]);
    setSelectedPlacementId(placementId);
  };

  const placeWords = () => {
    const text = cleanHandText(wordsDraft ?? '');
    if (!text) return;
    handlePlaceSticker(handTextStickerId, text);
    setWordsDraft(undefined);
  };

  // One switch for the pen, new Stickers and words, and the selected one.
  const switchInk = () => {
    const next: InkColor = ink === 'black' ? 'white' : 'black';
    setInkChoice(next);
    if (selectedPlacement && isInkedSticker(selectedPlacement.stickerId)) {
      applyIdle({ ink: next, placementId: selectedPlacement.placementId, type: 'set-bundled-sticker-ink' });
    }
  };

  const retry = () => {
    if (retrying) return;
    setRetrying(true);
    api.acquirePageLock(pageId).then(
      (result) => {
        if (!mountedRef.current) return;
        setRetrying(false);
        // The failed request may have reached the server; if the page already
        // holds the unsaved snapshot, that save went through.
        const current = viewRef.current;
        if (current && hasUnsaved) {
          const outcome = resolveRetryAfterUnknownSave({
            expectedRevision: sync.revision,
            local: current.history.present,
            serverDecoration: result.decoration,
            serverRevision: result.revision,
          });
          if (outcome.kind === 'already-saved') {
            commitView({ ...current, confirmed: current.history.present });
            setSavedOnce(true);
            dispatchSync({ revision: outcome.revision, type: 'save-recovered' });
            dispatchSync({ result, type: 'lock-result' });
            return;
          }
        }
        applyAcquire(result);
      },
      () => {
        if (!mountedRef.current) return;
        setRetrying(false);
        dispatchSync({ type: 'request-failed' });
      },
    );
  };

  const strokeCount = snapshot.doodleLayer.strokes.length;
  const selectedPlacement = snapshot.bundledStickerPlacements.find(
    (placement) => placement.placementId === selectedPlacementId,
  );
  const ink: InkColor = inkChoice ?? (snapshot.design?.ink === 'black' ? 'black' : 'white');
  const statusText = sync.saving
    ? '保存しています'
    : hasUnsaved
      ? 'まだ保存されていません'
      : savedOnce
        ? '保存しました'
        : undefined;

  const docked = canEdit && history !== undefined;
  // While the lock is being taken the dock is about to appear; size the
  // canvas for it already so the page does not jump.
  const canvasWidth = fittedCanvasWidth(
    { height: windowHeight, width: windowWidth },
    docked || sync.mode === 'acquiring',
  );

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={demoStyles.content}
        scrollEnabled={!drawing}
        style={demoStyles.screen}
        testID="group-editor"
      >
        {header}

        {photoUrl ? (
          <View style={[styles.canvasFit, { width: canvasWidth }]}>
            <FadeInView distance={6}>
              <DemoPageCanvas
                accessibilityLabel={`${pageLabel}ページ。線${strokeCount}本、Sticker${snapshot.bundledStickerPlacements.length}個。${
                  canEdit
                    ? drawing
                      ? 'ペンで描けます。'
                      : 'Stickerをタップで選べます。'
                    : '編集できません。'
                }`}
                drawing={drawing}
                drawingInk={ink}
                onCompleteStroke={canEdit ? handleCompleteStroke : undefined}
                onChangePlacement={
                  canEdit
                    ? (placementId, transform) =>
                        applyIdle({ ...transform, placementId, type: 'set-bundled-sticker-transform' })
                    : undefined
                }
                onSelectPlacement={canEdit ? setSelectedPlacementId : undefined}
                photoUri={photoUrl}
                selectedPlacementId={canEdit ? selectedPlacementId : undefined}
                snapshot={snapshot}
                testID="group-editor-canvas"
              />
            </FadeInView>
          </View>
        ) : (
          <PhotoPlaceholder />
        )}

        {statusText ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[demoStyles.context, styles.status]}
            testID="group-editor-status"
          >
            {statusText}
          </Text>
        ) : null}

        {canEdit && rejected !== undefined && rejected === view?.history.present ? (
          <DemoNotice role="alert" testID="group-editor-too-full">
            このページはこれ以上描きこめません。「もどす」で少し減らすと保存できます。
          </DemoNotice>
        ) : null}

        {sync.mode === 'acquiring' ? (
          <Text accessibilityLiveRegion="polite" style={demoStyles.body}>
            ページを確認しています
          </Text>
        ) : null}

        {sync.mode === 'read-only' ? (
          <ReadOnlyPanel
            hasUnsaved={hasUnsaved}
            onOpenReader={onOpenReader}
            onReload={onReload}
            onRetry={retry}
            reason={sync.reason}
            retrying={retrying}
          />
        ) : null}

        {footer}
      </ScrollView>

      {canEdit && history ? (
        <View style={demoStyles.dock}>
          <View style={demoStyles.dockInner}>
            <View style={demoStyles.dockToolbar}>
              <DemoButton
                accessibilityHint={
                  drawing
                    ? 'ペンをオフにして、画面をスクロールできるようにします。'
                    : '写真の上に指やマウスで線を描けるようにします。'
                }
                // Short, so the ink switch and three buttons fit beside it on a small phone.
                label="ペン"
                onPress={() => applyActions([{ type: drawing ? 'finish-drawing' : 'start-drawing' }])}
                icon="pen"
                selected={drawing}
                testID="group-editor-pen"
              />
              <InkSwitch ink={ink} onPress={switchInk} />
              <View style={demoStyles.dockSpacer} />
              <DemoIconButton
                disabled={history.past.length === 0}
                icon="undo"
                label="もどす"
                onPress={() => applyIdle({ type: 'undo' })}
                testID="group-editor-undo"
              />
              <DemoIconButton
                disabled={history.future.length === 0}
                icon="redo"
                label="やりなおす"
                onPress={() => applyIdle({ type: 'redo' })}
                testID="group-editor-redo"
              />
              <DemoIconButton
                accessibilityHint="このページの線をすべて消します。「もどす」で元に戻せます。"
                disabled={strokeCount === 0}
                icon="trash"
                label="線をぜんぶ消す"
                onPress={() => applyIdle({ type: 'clear' })}
                testID="group-editor-clear"
              />
            </View>

            {wordsDraft !== undefined && !selectedPlacement ? (
              <View style={styles.wordsRow} testID="group-editor-words">
                <TextInput
                  accessibilityLabel="手書きで置くことば"
                  autoFocus
                  maxLength={handTextMaxLength}
                  onChangeText={setWordsDraft}
                  onSubmitEditing={placeWords}
                  placeholder="ことばを入れる"
                  placeholderTextColor={ui.color.inkSoft}
                  returnKeyType="done"
                  style={[styles.headlineInput, styles.wordsInput]}
                  testID="group-editor-words-input"
                  value={wordsDraft}
                />
                <DemoButton
                  disabled={cleanHandText(wordsDraft).length === 0}
                  label="置く"
                  onPress={placeWords}
                  testID="group-editor-words-place"
                  variant="primary"
                />
                <DemoButton
                  label="やめる"
                  onPress={() => setWordsDraft(undefined)}
                  testID="group-editor-words-cancel"
                  variant="quiet"
                />
              </View>
            ) : selectedPlacement ? (
              <View style={demoStyles.dockStickerControls} testID="group-editor-sticker-controls">
                <DemoButton
                  label="完了"
                  onPress={() => setSelectedPlacementId(undefined)}
                  testID="group-editor-sticker-done"
                  variant="primary"
                />
                <ScrollView
                  contentContainerStyle={demoStyles.dockStickerButtonsContent}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={demoStyles.dockStickerButtons}
                >
                  {(
                    [
                      ['左', 'Stickerを左へ', { direction: 'left', type: 'move-bundled-sticker' }],
                      ['上', 'Stickerを上へ', { direction: 'up', type: 'move-bundled-sticker' }],
                      ['下', 'Stickerを下へ', { direction: 'down', type: 'move-bundled-sticker' }],
                      ['右', 'Stickerを右へ', { direction: 'right', type: 'move-bundled-sticker' }],
                      ['大きく', 'Stickerを大きく', { direction: 'larger', type: 'scale-bundled-sticker' }],
                      ['小さく', 'Stickerを小さく', { direction: 'smaller', type: 'scale-bundled-sticker' }],
                      ['左回り', 'Stickerを左に回す', { direction: 'left', type: 'rotate-bundled-sticker' }],
                      ['右回り', 'Stickerを右に回す', { direction: 'right', type: 'rotate-bundled-sticker' }],
                    ] as const
                  ).map(([label, hint, action]) => (
                    <DemoButton
                      accessibilityLabel={hint}
                      key={hint}
                      label={label}
                      onPress={() =>
                        applyIdle({
                          ...action,
                          placementId: selectedPlacement.placementId,
                        } as LocalDoodleHistoryAction)
                      }
                      testID={`group-editor-sticker-${action.type}-${action.direction}`}
                    />
                  ))}
                  <DemoButton
                    accessibilityHint="このStickerをページからはがします。「もどす」で元に戻せます。"
                    label="はがす"
                    onPress={() => {
                      applyIdle({
                        placementId: selectedPlacement.placementId,
                        type: 'remove-bundled-sticker',
                      });
                      setSelectedPlacementId(undefined);
                    }}
                    testID="group-editor-sticker-remove"
                  />
                </ScrollView>
              </View>
            ) : (
              <ScrollView
                contentContainerStyle={demoStyles.dockStickerTray}
                horizontal
                showsHorizontalScrollIndicator={false}
                testID="group-editor-sticker-tray"
              >
                <PressableScale
                  accessibilityHint="入れたことばを手書きの文字で置きます。"
                  accessibilityLabel="手書きの文字を置く"
                  accessibilityRole="button"
                  onPress={() => {
                    applyActions([{ type: 'finish-drawing' }]);
                    setWordsDraft('');
                  }}
                  pressedScale={0.88}
                  style={[demoStyles.dockStickerTile, inkTile(ink)]}
                  testID="group-editor-words-open"
                >
                  <Text style={[styles.wordsTile, { color: ink === 'black' ? '#111111' : '#FFFFFF' }]}>
                    文字
                  </Text>
                </PressableScale>
                {stickerTrayIds.map((stickerId) => {
                  const definition = findBundledStickerDefinition(stickerId);
                  if (!definition) return null;
                  return (
                    <PressableScale
                      accessibilityHint="ページのまんなかに置きます。置いたあと、指で動かせます。"
                      accessibilityLabel={`${stickerDisplayNames[definition.graphicKey]}のStickerを置く`}
                      accessibilityRole="button"
                      key={stickerId}
                      onPress={() => handlePlaceSticker(stickerId)}
                      pressedScale={0.88}
                      style={[demoStyles.dockStickerTile, inkTile(ink)]}
                      testID={`group-editor-place-${definition.graphicKey}`}
                    >
                      <StickerPreview graphicKey={definition.graphicKey} ink={ink} size={40} />
                    </PressableScale>
                  );
                })}
              </ScrollView>
            )}

            {selectedPlacement ? (
              <Text style={demoStyles.dockHint}>
                指で移動、2本指で大きさと向きを変えられます。
              </Text>
            ) : drawing ? (
              <Text style={demoStyles.dockHint}>
                ペンがオンの間、写真の上はスクロールしません。
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

// Black ink is shown on a paper-coloured tile, white ink on a dark one.
function inkTile(ink: InkColor) {
  return ink === 'black' ? styles.paperTile : null;
}

// The ink of the pen, new Stickers and words: one tap swaps black and white.
function InkSwitch({ ink, onPress }: { ink: InkColor; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityHint="黒と白を切りかえます。選んでいるStickerや文字の色も変わります。"
      accessibilityLabel={`インクの色：${ink === 'black' ? '黒' : '白'}`}
      accessibilityRole="button"
      onPress={onPress}
      pressedScale={0.9}
      style={styles.inkSwitch}
      testID="group-editor-ink"
    >
      <View style={[styles.inkDot, ink === 'black' ? styles.inkDotBlack : styles.inkDotWhite]} />
    </PressableScale>
  );
}

function ReadOnlyPanel({
  hasUnsaved,
  onOpenReader,
  onReload,
  onRetry,
  reason,
  retrying,
}: {
  hasUnsaved: boolean;
  onOpenReader: () => void;
  onReload: () => void;
  onRetry: () => void;
  reason: 'locked-by-other' | 'lock-lost' | 'stale-revision' | 'completed' | 'offline' | undefined;
  retrying: boolean;
}) {
  switch (reason) {
    case 'completed':
      return (
        <View testID="group-editor-readonly-completed">
          <DemoNotice role="alert">
            {hasUnsaved
              ? 'このZINEは完成しました。保存されていなかった直前の変更は、反映されていません。'
              : 'このZINEは完成しました。もう編集できません。'}
          </DemoNotice>
          <View style={demoStyles.row}>
            <DemoButton label="ZINEを読む" onPress={onOpenReader} testID="group-editor-open-reader" variant="primary" />
          </View>
        </View>
      );
    case 'lock-lost':
    case 'stale-revision':
      return (
        <View testID="group-editor-readonly-lost">
          <DemoNotice role="alert">
            {hasUnsaved
              ? 'このページの編集権がなくなりました。直前の変更は保存されていません。'
              : 'このページの編集権がなくなりました。'}
          </DemoNotice>
          <View style={demoStyles.row}>
            <DemoButton label="最新を読みこむ" onPress={onReload} testID="group-editor-reload" variant="primary" />
          </View>
        </View>
      );
    case 'offline':
      return (
        <View testID="group-editor-readonly-offline">
          <DemoNotice role="alert">
            {hasUnsaved
              ? '通信できませんでした。変更は保存されていません。'
              : '通信できませんでした。'}
          </DemoNotice>
          <View style={demoStyles.row}>
            <DemoButton
              disabled={retrying}
              label={retrying ? '確認しています' : 'もう一度ためす'}
              onPress={onRetry}
              testID="group-editor-retry"
              variant="primary"
            />
            {hasUnsaved ? (
              <DemoButton label="最新を読みこむ" onPress={onReload} testID="group-editor-reload" />
            ) : null}
          </View>
        </View>
      );
    default:
      return (
        <View testID="group-editor-readonly-locked">
          <DemoNotice role="alert">ほかのメンバーがこのページを編集しています。</DemoNotice>
          <View style={demoStyles.row}>
            <DemoButton
              disabled={retrying}
              label={retrying ? '確認しています' : 'もう一度ためす'}
              onPress={onRetry}
              testID="group-editor-retry"
              variant="primary"
            />
          </View>
        </View>
      );
  }
}

// ---------------------------------------------------------------------------
// The Editor: pages, completion
// ---------------------------------------------------------------------------

export function GroupEditor({
  context,
  onBack,
  onCompleted,
  onOpenReview,
  zineId,
}: {
  context: GroupScreenContext;
  onBack: () => void;
  onCompleted: () => void;
  // Approval happens on the review screen, where no Page is held.
  onOpenReview: () => void;
  zineId: string;
}) {
  const { api, ensureUrls, groupId, urls } = context;
  const live = useLiveData(async () => {
    const bundle = await loadZineBundle(api, groupId, zineId);
    ensureUrls(pagePhotoPaths(bundle));
    return bundle;
  }, pollIntervalMs);

  const mountedRef = useRef(true);
  const [pageIndex, setPageIndex] = useState(0);
  const [epoch, setEpoch] = useState(0);
  const [pageUnsaved, setPageUnsaved] = useState(false);
  // undefined = show the ZINE's own title (so a rename by someone else shows up).
  const [titleDraft, setTitleDraft] = useState<string | undefined>();
  const [renaming, setRenaming] = useState(false);
  const renamingRef = useRef(false);
  const [renameError, setRenameError] = useState<string | undefined>();
  // While a style is being applied no Page is open, so every Page can be taken.
  const [styling, setStyling] = useState<{ done: number; total: number } | undefined>();
  const stylingRef = useRef(false);
  const [styleMessage, setStyleMessage] = useState<string | undefined>();
  const [headlineDraft, setHeadlineDraft] = useState<{ pageId: string; text: string } | undefined>();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const completed = live.data?.zine.status === 'completed';
  useEffect(() => {
    if (completed) onCompleted();
  }, [completed, onCompleted]);

  const reloadPage = useCallback(() => setEpoch((value) => value + 1), []);
  // After our own save the ZINE revision and approvals on screen are out of date.
  const reloadLive = live.reload;
  const handleZineChanged = useCallback(() => {
    void reloadLive();
  }, [reloadLive]);
  const handleSaved = handleZineChanged;

  if (live.status === 'loading') {
    return <LoadingView label="ZINEを読みこんでいます" testID="group-editor-loading" />;
  }
  if (!live.data) {
    return (
      <View style={demoStyles.screen}>
        <ErrorView
          message={errorMessage(live.errorCode, 'load')}
          onRetry={live.refresh}
          testID="group-editor-error"
        />
        <View style={demoStyles.row}>
          <DemoButton label="← ZINE一覧へ" onPress={onBack} testID="group-editor-back" variant="quiet" />
        </View>
      </View>
    );
  }

  const { approvals, members, pages, posts, zine } = live.data;
  if (completed) {
    return <LoadingView label="完成したZINEを開いています" testID="group-editor-completed" />;
  }
  if (styling) {
    return (
      <LoadingView
        label={`スタイルを変えています（${styling.done} / ${styling.total}）`}
        testID="group-editor-styling"
      />
    );
  }
  if (pages.length === 0) {
    return (
      <View style={demoStyles.screen}>
        <DemoNotice role="alert">このZINEにはページがありません。</DemoNotice>
        <View style={demoStyles.row}>
          <DemoButton label="← ZINE一覧へ" onPress={onBack} testID="group-editor-back" variant="quiet" />
        </View>
      </View>
    );
  }

  const index = Math.min(pageIndex, pages.length - 1);
  const page = pages[index];
  const post = posts.find((candidate) => candidate.id === page.postId);
  const photoUrl = post ? urls[post.objectPath] : undefined;
  const pageLabel = `${index + 1} / ${pages.length}`;
  const summary = summarizeApprovals(approvals, members, zine.revision);
  const approvalLine =
    summary.approved === 0
      ? `${summary.required}人中0人が承認`
      : `${summary.required}人中${summary.approved}人が承認（${summary.approvedNames.join('、')}）`;

  const changePage = (nextIndex: number) => {
    setPageIndex(nextIndex);
  };

  // What a style lays a Page out from.
  const styleInput = (target: GroupZinePage, headline: string | undefined) => {
    const targetPost = posts.find((candidate) => candidate.id === target.postId);
    return {
      author: members.find((member) => member.memberId === targetPost?.authorId)?.displayName,
      caption: targetPost?.caption,
      count: pages.length,
      date: targetPost?.localDate,
      headline,
      index: pages.indexOf(target),
      title: zine.title,
    };
  };

  const runDesignJobs = async (jobs: readonly DesignJob[]) => {
    if (stylingRef.current || jobs.length === 0) return;
    stylingRef.current = true;
    setStyleMessage(undefined);
    setStyling({ done: 0, total: jobs.length });
    // The open Page closes first: it sends what was not saved yet and gives
    // the Page back, and saveDesign waits for that.
    await new Promise((resolve) => setTimeout(resolve, 150));
    const outcomes: DesignOutcome[] = [];
    for (const job of jobs) {
      outcomes.push(await saveDesign(api, job));
      if (mountedRef.current) setStyling({ done: outcomes.length, total: jobs.length });
    }
    try {
      await reloadLive();
    } catch {
      // The next refresh shows the Pages.
    }
    stylingRef.current = false;
    if (!mountedRef.current) return;
    setHeadlineDraft(undefined);
    setStyleMessage(designResultMessage(outcomes));
    setStyling(undefined);
    reloadPage();
  };

  // Every Page gets the style; a Page keeps the headline it already has.
  const applyStyle = (style: DesignStyle | undefined) => {
    void runDesignJobs(
      pages.map((target) => ({
        make: (current) =>
          style ? buildPageDesign(style, styleInput(target, current.design?.headline)) : undefined,
        pageId: target.id,
      })),
    );
  };

  const currentDesign = page.decoration.design;
  const headlineText =
    headlineDraft?.pageId === page.id ? headlineDraft.text : (currentDesign?.headline ?? '');
  const applyHeadline = () => {
    void runDesignJobs([
      {
        make: (current) =>
          current.design
            ? buildPageDesign(current.design.style, styleInput(page, headlineText))
            : undefined,
        pageId: page.id,
      },
    ]);
  };

  // Commits on blur and on submit; an empty value falls back to the current title.
  const commitTitle = () => {
    if (renamingRef.current || titleDraft === undefined) return;
    const text = titleDraft.trim();
    if (text.length === 0 || text === zine.title) {
      setTitleDraft(undefined);
      return;
    }
    renamingRef.current = true;
    setRenaming(true);
    setRenameError(undefined);
    const finish = (failure: string | undefined) => {
      renamingRef.current = false;
      if (!mountedRef.current) return;
      setRenaming(false);
      setTitleDraft(undefined);
      setRenameError(failure);
    };
    api.renameZine(zine.id, text).then(
      async () => {
        try {
          await reloadLive();
        } catch {
          // The title is saved; the next refresh shows it.
        }
        finish(undefined);
      },
      (error: unknown) => finish(errorMessage(errorCodeOf(error), 'rename')),
    );
  };

  const header = (
    <>
      <View style={styles.header}>
        <DemoIconButton
          icon="back"
          label="ZINE一覧へもどる"
          onPress={onBack}
          testID="group-editor-back"
        />
        <TextInput
          accessibilityLabel="ZINEのタイトル"
          editable={!renaming}
          maxLength={30}
          onBlur={commitTitle}
          onChangeText={(text) => {
            setRenameError(undefined);
            setTitleDraft(text);
          }}
          onSubmitEditing={commitTitle}
          style={styles.titleInput}
          testID="group-editor-title"
          value={titleDraft ?? zine.title}
        />
        <Chip label={pageLabel} />
      </View>
      {renameError ? (
        <DemoNotice role="alert" testID="group-editor-rename-error">
          {renameError}
        </DemoNotice>
      ) : null}
      <View style={styles.segments}>
        <ProgressSegments count={pages.length} current={index} />
      </View>
    </>
  );

  const footer = (
    <>
      <View style={[demoStyles.row, groupStyles.pager]}>
        <DemoButton
          disabled={index === 0}
          label="前のページ"
          onPress={() => changePage(index - 1)}
          testID="group-editor-previous"
        />
        <Text style={groupStyles.pageLabel}>{pageLabel}</Text>
        <DemoButton
          disabled={index >= pages.length - 1}
          label="次のページ"
          onPress={() => changePage(index + 1)}
          testID="group-editor-next"
        />
      </View>

      <View style={styles.approvalSection} testID="group-editor-style">
        <Text accessibilityRole="header" style={styles.approvalTitle}>
          スタイル
        </Text>
        <Text style={demoStyles.body}>
          ZINE全体の見た目を一度に変えます。線やStickerはそのまま残り、何度でも変えられます。
        </Text>
        <View style={demoStyles.row}>
          {designStyles.map((style) => (
            <DemoButton
              key={style}
              label={zineStyleNames[style]}
              onPress={() => applyStyle(style)}
              selected={currentDesign?.style === style}
              testID={`group-editor-style-${style}`}
            />
          ))}
          <DemoButton
            label="スタイルなし"
            onPress={() => applyStyle(undefined)}
            testID="group-editor-style-none"
            variant="quiet"
          />
        </View>
        {currentDesign ? (
          <>
            <TextInput
              accessibilityLabel="このページの見出し"
              maxLength={pageDesignLimits.headlineLength}
              onChangeText={(text) => setHeadlineDraft({ pageId: page.id, text })}
              onSubmitEditing={applyHeadline}
              placeholder="このページの見出し（なくても大丈夫）"
              placeholderTextColor={ui.color.inkSoft}
              returnKeyType="done"
              style={styles.headlineInput}
              testID="group-editor-headline"
              value={headlineText}
            />
            <View style={demoStyles.row}>
              <DemoButton
                disabled={headlineText.trim() === (currentDesign.headline ?? '')}
                label="見出しを変える"
                onPress={applyHeadline}
                testID="group-editor-headline-apply"
              />
            </View>
            <Text style={demoStyles.body}>
              タイトルやひとことを変えたあとは、もう一度スタイルを押すと反映されます。
            </Text>
          </>
        ) : null}
        {styleMessage ? (
          <DemoNotice testID="group-editor-style-message">
            {styleMessage}
          </DemoNotice>
        ) : null}
      </View>

      <View style={styles.approvalSection} testID="group-editor-approval">
        <Text accessibilityRole="header" style={styles.approvalTitle}>
          完成の承認
        </Text>
        <Text style={demoStyles.body}>
          全員が承認すると、このZINEは完成して編集できなくなります。
        </Text>
        <Text accessibilityLiveRegion="polite" style={demoStyles.body} testID="group-editor-approvals">
          {approvalLine}
        </Text>
        <View style={styles.approvalBar}>
          <ProgressBar ratio={summary.required > 0 ? summary.approved / summary.required : 0} />
        </View>
        <Text style={demoStyles.body}>
          完成の確認では、全ページを順に見てから承認できます。ページを変更すると、それまでの承認は取り消されます。
        </Text>
        {pageUnsaved ? (
          <Text style={demoStyles.body}>変更の保存が終わると、確認へ進めます。</Text>
        ) : null}
        <View style={demoStyles.row}>
          <DemoButton
            disabled={pageUnsaved}
            icon="sparkle"
            label="完成の確認へ"
            onPress={onOpenReview}
            testID="group-editor-open-review"
            variant="primary"
          />
        </View>
      </View>

      <LiveStatus live={live} testID="group-editor-live" />
    </>
  );

  return (
    <PageSession
      api={api}
      footer={footer}
      header={header}
      key={`${page.id}:${epoch}`}
      onOpenReader={onCompleted}
      onReload={reloadPage}
      onSaved={handleSaved}
      onZineChanged={handleZineChanged}
      onUnsavedChange={setPageUnsaved}
      page={page}
      pageLabel={`${index + 1}`}
      photoUrl={photoUrl}
    />
  );
}

const { space } = prototypeTokens;

const styles = StyleSheet.create({
  approvalBar: { marginTop: space.sm },
  // A flat section under a hairline, not a card.
  approvalSection: {
    borderTopColor: demoColor.hairline,
    borderTopWidth: 1,
    marginTop: space.lg,
    paddingTop: space.lg,
  },
  approvalTitle: { color: demoColor.textPrimary, ...ui.type.title },
  canvasFit: { alignSelf: 'center' },
  header: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  headlineInput: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 12,
    borderWidth: 1,
    color: ui.color.ink,
    fontSize: 16, // 16px minimum: iOS Safari zooms the page into smaller inputs.
    marginTop: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  inkDot: { borderRadius: 11, height: 22, width: 22 },
  inkDotBlack: { backgroundColor: '#111111' },
  inkDotWhite: { backgroundColor: '#FFFFFF', borderColor: '#111111', borderWidth: 2 },
  inkSwitch: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  paperTile: { backgroundColor: '#F2EFE8' },
  root: { backgroundColor: ui.color.canvas, flex: 1 },
  segments: { marginBottom: space.md, marginTop: space.md },
  status: { color: demoColor.textSecondary, marginTop: space.sm },
  // The title is edited in place: same type as plain text, a hairline marks it.
  wordsInput: { flex: 1, marginTop: 0, minWidth: 0 },
  wordsRow: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
  wordsTile: { fontFamily: 'ZineHand', fontSize: 20 },
  titleInput: {
    borderBottomColor: demoColor.hairline,
    borderBottomWidth: 1,
    borderWidth: 0,
    color: demoColor.textPrimary,
    flex: 1,
    ...ui.type.title,
    minHeight: 44,
    minWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 4,
  },
});
