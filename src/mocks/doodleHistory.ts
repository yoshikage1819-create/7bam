import type {
  DoodleLockStatus,
  DoodleToolState,
} from './doodle';
import type { EditorScreenStatus } from './editor';
import {
  createEmptyPageDoodleLayer,
  createPageDoodleLayer,
  validateDoodleStroke,
  type DoodleStroke,
  type InkColor,
} from '../doodle/strokeSchema.ts';
import {
  createEmptyPageDecorationSnapshot,
  createPageDecorationSnapshot,
  normalizeBundledStickerZOrder,
  normalizeRotationDegrees,
  provisionalStickerPlacement,
  validateBundledStickerPlacement,
  validatePageDecorationSnapshot,
  type BundledStickerPlacement,
  type PageDecorationSnapshot,
} from '../stickers/stickerSchema.ts';
import type { PageDesign } from '../stickers/pageDesign.ts';

export const localDoodleHistoryLimit = 20;

export type DoodleSnapshot = PageDecorationSnapshot;

export type LocalLeaseStatus = 'confirmed' | 'unavailable';

export type LocalZineStatus = 'editing' | 'completed';

export type DoodleAccess = {
  leaseStatus: LocalLeaseStatus;
  lockStatus: DoodleLockStatus;
  screenStatus: EditorScreenStatus;
  zineStatus: LocalZineStatus;
};

export type LocalMockSaveRequest = {
  expectedRevision: number;
  id: string;
  snapshot: DoodleSnapshot;
};

export type DoodleErrorReason =
  | 'completed'
  | 'lease-unavailable'
  | 'lock-lost'
  | 'lock-unavailable'
  | 'local-save-failed'
  | 'screen-unavailable'
  | 'stale-revision';

export type LocalDoodleHistoryState = {
  access: DoodleAccess;
  errorReason?: DoodleErrorReason;
  expectedRevision: number;
  future: readonly DoodleSnapshot[];
  lastSavedSnapshot: DoodleSnapshot;
  past: readonly DoodleSnapshot[];
  pendingSave?: LocalMockSaveRequest;
  present: DoodleSnapshot;
  state: DoodleToolState;
};

export type LocalDoodleHistoryAction =
  | { type: 'start-drawing' }
  | { stroke: DoodleStroke; type: 'complete-stroke' }
  | { type: 'finish-drawing' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'clear' }
  | { strokeIds: readonly string[]; type: 'erase-strokes' }
  | { placement: BundledStickerPlacement; type: 'place-bundled-sticker' }
  | { placementId: string; type: 'move-bundled-sticker'; direction: 'up' | 'down' | 'left' | 'right' }
  | {
      placementId: string;
      rotationDegrees: number;
      scale: number;
      type: 'set-bundled-sticker-transform';
      x: number;
      y: number;
    }
  | { placementId: string; type: 'scale-bundled-sticker'; direction: 'smaller' | 'larger' }
  | { placementId: string; type: 'rotate-bundled-sticker'; direction: 'left' | 'right' }
  | { placementId: string; type: 'move-bundled-sticker-z-order'; direction: 'backward' | 'forward' }
  | { placementId: string; type: 'remove-bundled-sticker' }
  | { ink: InkColor; placementId: string; type: 'set-bundled-sticker-ink' }
  // The look of the Page; undefined takes it away. One Undo step.
  | { design: PageDesign | undefined; type: 'set-design' }
  | { requestId: string; type: 'start-local-save' }
  | {
      expectedRevision: number;
      requestId: string;
      type: 'acknowledge-local-save';
    }
  | { type: 'preview-local-save-failure' }
  | { type: 'discard-local-changes' }
  | { serverRevision: number; type: 'retry-local-save' }
  | {
      latestSnapshot: DoodleSnapshot;
      serverRevision: number;
      type: 'recover-local-lock';
    }
  | {
      latestSnapshot: DoodleSnapshot;
      serverRevision: number;
      type: 'adopt-latest-local-snapshot';
    }
  | { access: DoodleAccess; type: 'set-access' };

export function createLocalDoodleHistoryState({
  access = localDoodleEditableAccess,
  expectedRevision = 1,
  snapshot = createEmptyPageDecorationSnapshot()!,
}: {
  access?: DoodleAccess;
  expectedRevision?: number;
  snapshot?: DoodleSnapshot;
} = {}): LocalDoodleHistoryState {
  const validatedSnapshot = validatePageDecorationSnapshot(snapshot)
    ? snapshot
    : createEmptyPageDecorationSnapshot()!;
  return {
    access,
    expectedRevision,
    future: [],
    lastSavedSnapshot: validatedSnapshot,
    past: [],
    present: validatedSnapshot,
    state: canEditAccess(access) ? 'idle' : 'read-only',
  };
}

export const localDoodleEditableAccess: DoodleAccess = {
  leaseStatus: 'confirmed',
  lockStatus: 'mine',
  screenStatus: 'ready',
  zineStatus: 'editing',
};

export function canEditAccess(access: DoodleAccess) {
  return (
    access.screenStatus === 'ready' &&
    access.lockStatus === 'mine' &&
    access.leaseStatus === 'confirmed' &&
    access.zineStatus !== 'completed'
  );
}

export function canMutateDoodle(state: LocalDoodleHistoryState) {
  return (
    canEditAccess(state.access) &&
    (state.state === 'idle' || state.state === 'drawing')
  );
}

export function isDoodleDirty(state: LocalDoodleHistoryState) {
  return !sameSnapshot(state.present, state.lastSavedSnapshot);
}

export function reduceLocalDoodleHistory(
  state: LocalDoodleHistoryState,
  action: LocalDoodleHistoryAction,
): LocalDoodleHistoryState {
  switch (action.type) {
    case 'set-access':
      return reduceAccess(state, action.access);
    case 'start-drawing':
      return state.state === 'idle' && canMutateDoodle(state)
        ? { ...state, state: 'drawing' }
        : state;
    case 'complete-stroke':
      return completeStroke(state, action.stroke);
    case 'finish-drawing':
      return state.state === 'drawing'
        ? { ...state, state: canEditAccess(state.access) ? 'idle' : 'read-only' }
        : state;
    case 'undo':
      return undo(state);
    case 'redo':
      return redo(state);
    case 'clear':
      return clear(state);
    case 'erase-strokes':
      return eraseStrokes(state, action.strokeIds);
    case 'place-bundled-sticker':
      return placeBundledSticker(state, action.placement);
    case 'move-bundled-sticker':
      return moveBundledSticker(state, action.placementId, action.direction);
    case 'set-bundled-sticker-transform':
      return setBundledStickerTransform(state, action);
    case 'scale-bundled-sticker':
      return scaleBundledSticker(state, action.placementId, action.direction);
    case 'rotate-bundled-sticker':
      return rotateBundledSticker(state, action.placementId, action.direction);
    case 'move-bundled-sticker-z-order':
      return moveBundledStickerZOrder(state, action.placementId, action.direction);
    case 'remove-bundled-sticker':
      return removeBundledSticker(state, action.placementId);
    case 'set-bundled-sticker-ink':
      return updateBundledStickerPlacement(state, action.placementId, (placement) =>
        placement.ink === action.ink || (placement.ink === undefined && action.ink === 'black')
          ? undefined
          : { ...placement, ink: action.ink },
      );
    case 'set-design':
      return setDesign(state, action.design);
    case 'start-local-save':
      return startLocalSave(state, action.requestId);
    case 'acknowledge-local-save':
      return acknowledgeLocalSave(state, action);
    case 'preview-local-save-failure':
      return state.state === 'idle' && canEditAccess(state.access) && isDoodleDirty(state)
        ? { ...state, errorReason: 'local-save-failed', state: 'failed' }
        : state;
    case 'discard-local-changes':
      return discardLocalChanges(state);
    case 'retry-local-save':
      return retryLocalSave(state, action.serverRevision);
    case 'recover-local-lock':
      return recoverLocalLock(state, action);
    case 'adopt-latest-local-snapshot':
      return adoptLatestLocalSnapshot(state, action);
  }
}

function completeStroke(
  state: LocalDoodleHistoryState,
  stroke: DoodleStroke,
): LocalDoodleHistoryState {
  if (
    state.state !== 'drawing' ||
    !canMutateDoodle(state) ||
    !validateDoodleStroke(stroke) ||
    state.present.doodleLayer.strokes.some(({ strokeId }) => strokeId === stroke.strokeId)
  ) {
    return state;
  }

  const doodleLayer = createPageDoodleLayer([...state.present.doodleLayer.strokes, stroke]);
  const nextSnapshot = doodleLayer
    ? createPageDecorationSnapshot({ bundledStickerPlacements: state.present.bundledStickerPlacements, design: state.present.design, doodleLayer })
    : undefined;
  return nextSnapshot ? commitSnapshot(state, nextSnapshot, 'drawing') : state;
}

function undo(state: LocalDoodleHistoryState): LocalDoodleHistoryState {
  const previousSnapshot = state.past.at(-1);
  if (state.state !== 'idle' || !canMutateDoodle(state) || !previousSnapshot) {
    return state;
  }

  return {
    ...state,
    future: [state.present, ...state.future],
    past: state.past.slice(0, -1),
    present: previousSnapshot,
  };
}

function redo(state: LocalDoodleHistoryState): LocalDoodleHistoryState {
  const nextSnapshot = state.future[0];
  if (state.state !== 'idle' || !canMutateDoodle(state) || !nextSnapshot) {
    return state;
  }

  return {
    ...state,
    future: state.future.slice(1),
    past: trimPast([...state.past, state.present]),
    present: nextSnapshot,
  };
}

// The eraser: removes the named lines as one step, with the pen still on.
function eraseStrokes(
  state: LocalDoodleHistoryState,
  strokeIds: readonly string[],
): LocalDoodleHistoryState {
  if (state.state !== 'drawing' || !canMutateDoodle(state)) return state;
  const erased = new Set(strokeIds);
  const strokes = state.present.doodleLayer.strokes;
  const kept = strokes.filter(({ strokeId }) => !erased.has(strokeId));
  if (kept.length === strokes.length) return state;
  const doodleLayer = createPageDoodleLayer(kept);
  const nextSnapshot = doodleLayer
    ? createPageDecorationSnapshot({ bundledStickerPlacements: state.present.bundledStickerPlacements, design: state.present.design, doodleLayer })
    : undefined;
  return nextSnapshot ? commitSnapshot(state, nextSnapshot, 'drawing') : state;
}

function clear(state: LocalDoodleHistoryState): LocalDoodleHistoryState {
  if (state.state !== 'idle' || !canMutateDoodle(state) || state.present.doodleLayer.strokes.length === 0) {
    return state;
  }

  const present = createPageDecorationSnapshot({
    bundledStickerPlacements: state.present.bundledStickerPlacements,
    design: state.present.design,
    doodleLayer: createEmptyPageDoodleLayer(),
  });
  return present ? commitSnapshot(state, present) : state;
}

function placeBundledSticker(state: LocalDoodleHistoryState, placement: BundledStickerPlacement) {
  if (!canMutateSticker(state) || !validateBundledStickerPlacement(placement) || state.present.bundledStickerPlacements.some((item) => item.placementId === placement.placementId)) {
    return state;
  }
  const placements = normalizeBundledStickerZOrder([
    ...state.present.bundledStickerPlacements,
    { ...placement, zOrder: state.present.bundledStickerPlacements.length },
  ]);
  return placements ? commitStickerPlacements(state, placements) : state;
}

function moveBundledSticker(state: LocalDoodleHistoryState, placementId: string, direction: 'up' | 'down' | 'left' | 'right') {
  const delta = {
    down: { x: 0, y: provisionalStickerPlacement.moveStep },
    left: { x: -provisionalStickerPlacement.moveStep, y: 0 },
    right: { x: provisionalStickerPlacement.moveStep, y: 0 },
    up: { x: 0, y: -provisionalStickerPlacement.moveStep },
  }[direction];
  return updateBundledStickerPlacement(state, placementId, (placement) => {
    const x = placement.x + delta.x;
    const y = placement.y + delta.y;
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { ...placement, x, y } : undefined;
  });
}

// A drag or pinch ends as one committed transform, so it is one Undo step.
function setBundledStickerTransform(
  state: LocalDoodleHistoryState,
  action: { placementId: string; rotationDegrees: number; scale: number; x: number; y: number },
) {
  const rotationDegrees = normalizeRotationDegrees(action.rotationDegrees);
  if (
    rotationDegrees === undefined ||
    !Number.isFinite(action.x) ||
    !Number.isFinite(action.y) ||
    !Number.isFinite(action.scale)
  ) {
    return state;
  }
  const x = Math.min(1, Math.max(0, action.x));
  const y = Math.min(1, Math.max(0, action.y));
  const scale = Number(
    Math.min(
      provisionalStickerPlacement.maxScale,
      Math.max(provisionalStickerPlacement.minScale, action.scale),
    ).toFixed(4),
  );
  return updateBundledStickerPlacement(state, action.placementId, (placement) =>
    placement.x === x &&
    placement.y === y &&
    placement.scale === scale &&
    placement.rotationDegrees === rotationDegrees
      ? undefined
      : { ...placement, rotationDegrees, scale, x, y },
  );
}

function scaleBundledSticker(state: LocalDoodleHistoryState, placementId: string, direction: 'smaller' | 'larger') {
  const delta = direction === 'larger' ? provisionalStickerPlacement.scaleStep : -provisionalStickerPlacement.scaleStep;
  return updateBundledStickerPlacement(state, placementId, (placement) => {
    const scale = Number((placement.scale + delta).toFixed(4));
    return scale >= provisionalStickerPlacement.minScale && scale <= provisionalStickerPlacement.maxScale
      ? { ...placement, scale }
      : undefined;
  });
}

function rotateBundledSticker(state: LocalDoodleHistoryState, placementId: string, direction: 'left' | 'right') {
  const delta = direction === 'right' ? provisionalStickerPlacement.rotationStepDegrees : -provisionalStickerPlacement.rotationStepDegrees;
  return updateBundledStickerPlacement(state, placementId, (placement) => {
    const rotationDegrees = normalizeRotationDegrees(placement.rotationDegrees + delta);
    return rotationDegrees === undefined || rotationDegrees === placement.rotationDegrees
      ? undefined
      : { ...placement, rotationDegrees };
  });
}

function moveBundledStickerZOrder(state: LocalDoodleHistoryState, placementId: string, direction: 'backward' | 'forward') {
  if (!canMutateSticker(state)) return state;
  const ordered = normalizeBundledStickerZOrder(state.present.bundledStickerPlacements);
  const index = ordered?.findIndex((placement) => placement.placementId === placementId) ?? -1;
  const target = direction === 'forward' ? index + 1 : index - 1;
  if (!ordered || index < 0 || target < 0 || target >= ordered.length) return state;
  const swapped = ordered.slice();
  [swapped[index], swapped[target]] = [swapped[target], swapped[index]];
  const placements = normalizeBundledStickerZOrder(swapped.map((placement, zOrder) => ({ ...placement, zOrder })));
  return placements ? commitStickerPlacements(state, placements) : state;
}

function removeBundledSticker(state: LocalDoodleHistoryState, placementId: string) {
  if (!canMutateSticker(state)) return state;
  const remaining = state.present.bundledStickerPlacements.filter((placement) => placement.placementId !== placementId);
  if (remaining.length === state.present.bundledStickerPlacements.length) return state;
  const placements = normalizeBundledStickerZOrder(remaining);
  return placements ? commitStickerPlacements(state, placements) : state;
}

function updateBundledStickerPlacement(
  state: LocalDoodleHistoryState,
  placementId: string,
  update: (placement: BundledStickerPlacement) => BundledStickerPlacement | undefined,
) {
  if (!canMutateSticker(state)) return state;
  const current = state.present.bundledStickerPlacements.find((placement) => placement.placementId === placementId);
  const next = current ? update(current) : undefined;
  if (!next || !validateBundledStickerPlacement(next)) return state;
  const placements = state.present.bundledStickerPlacements.map((placement) => placement.placementId === placementId ? next : placement);
  return commitStickerPlacements(state, placements);
}

function canMutateSticker(state: LocalDoodleHistoryState) {
  return state.state === 'idle' && canEditAccess(state.access);
}

function commitStickerPlacements(state: LocalDoodleHistoryState, bundledStickerPlacements: readonly BundledStickerPlacement[]) {
  const present = createPageDecorationSnapshot({ bundledStickerPlacements, design: state.present.design, doodleLayer: state.present.doodleLayer });
  return present ? commitSnapshot(state, present) : state;
}

function setDesign(state: LocalDoodleHistoryState, design: PageDesign | undefined) {
  if (!canMutateSticker(state)) return state;
  const present = createPageDecorationSnapshot({
    bundledStickerPlacements: state.present.bundledStickerPlacements,
    design,
    doodleLayer: state.present.doodleLayer,
  });
  return present ? commitSnapshot(state, present) : state;
}

function startLocalSave(
  state: LocalDoodleHistoryState,
  requestId: string,
): LocalDoodleHistoryState {
  if (
    state.state !== 'idle' ||
    !canEditAccess(state.access) ||
    !isDoodleDirty(state)
  ) {
    return state;
  }

  return {
    ...state,
    pendingSave: {
      expectedRevision: state.expectedRevision,
      id: requestId,
      snapshot: state.present,
    },
    state: 'saving',
  };
}

function acknowledgeLocalSave(
  state: LocalDoodleHistoryState,
  action: Extract<LocalDoodleHistoryAction, { type: 'acknowledge-local-save' }>,
): LocalDoodleHistoryState {
  const pendingSave = state.pendingSave;
  if (
    state.state !== 'saving' ||
    !pendingSave ||
    pendingSave.id !== action.requestId ||
    pendingSave.expectedRevision !== action.expectedRevision ||
    state.expectedRevision !== action.expectedRevision ||
    !canEditAccess(state.access)
  ) {
    if (state.state === 'saving' && pendingSave && pendingSave.id === action.requestId) {
      return toConflict(state);
    }
    return state;
  }

  return {
    ...state,
    errorReason: undefined,
    expectedRevision: state.expectedRevision + 1,
    lastSavedSnapshot: pendingSave.snapshot,
    pendingSave: undefined,
    state: 'idle',
  };
}

function discardLocalChanges(
  state: LocalDoodleHistoryState,
): LocalDoodleHistoryState {
  if (state.state !== 'failed' && state.state !== 'conflict') {
    return state;
  }

  return {
    ...state,
    errorReason: undefined,
    future: [],
    past: [],
    pendingSave: undefined,
    present: state.lastSavedSnapshot,
    state: canEditAccess(state.access) ? 'idle' : 'read-only',
  };
}

function retryLocalSave(
  state: LocalDoodleHistoryState,
  serverRevision: number,
): LocalDoodleHistoryState {
  if (!canEditAccess(state.access)) {
    return state;
  }
  if (state.state === 'failed') {
    return startLocalSave(
      { ...state, errorReason: undefined, state: 'idle' },
      `local-retry-r${state.expectedRevision}`,
    );
  }
  if (state.state !== 'conflict') {
    return state;
  }
  if (serverRevision !== state.expectedRevision) {
    return toConflict(state);
  }

  return startLocalSave(
    { ...state, errorReason: undefined, state: 'idle' },
    `local-retry-r${state.expectedRevision}`,
  );
}

function recoverLocalLock(
  state: LocalDoodleHistoryState,
  action: Extract<LocalDoodleHistoryAction, { type: 'recover-local-lock' }>,
): LocalDoodleHistoryState {
  if (
    state.state !== 'read-only' ||
    !canEditAccess(state.access) ||
    !validatePageDecorationSnapshot(action.latestSnapshot)
  ) {
    return state;
  }
  if (action.serverRevision !== state.expectedRevision) {
    return toConflict({ ...state, lastSavedSnapshot: action.latestSnapshot });
  }

  return { ...state, errorReason: undefined, state: 'idle' };
}

function adoptLatestLocalSnapshot(
  state: LocalDoodleHistoryState,
  action: Extract<
    LocalDoodleHistoryAction,
    { type: 'adopt-latest-local-snapshot' }
  >,
): LocalDoodleHistoryState {
  if (state.state !== 'conflict' || !validatePageDecorationSnapshot(action.latestSnapshot)) {
    return state;
  }

  return {
    ...state,
    errorReason: undefined,
    expectedRevision: action.serverRevision,
    future: [],
    lastSavedSnapshot: action.latestSnapshot,
    past: [],
    pendingSave: undefined,
    present: action.latestSnapshot,
    state: canEditAccess(state.access) ? 'idle' : 'read-only',
  };
}

function reduceAccess(
  state: LocalDoodleHistoryState,
  access: DoodleAccess,
): LocalDoodleHistoryState {
  if (!canEditAccess(access)) {
    return {
      ...state,
      access,
      errorReason: readOnlyReason(access),
      pendingSave: undefined,
      state: 'read-only',
    };
  }

  return { ...state, access };
}

function commitSnapshot(
  state: LocalDoodleHistoryState,
  present: DoodleSnapshot,
  nextState: DoodleToolState = 'idle',
): LocalDoodleHistoryState {
  if (!validatePageDecorationSnapshot(present) || sameSnapshot(state.present, present)) {
    return state;
  }

  return {
    ...state,
    future: [],
    past: trimPast([...state.past, state.present]),
    present,
    state: nextState,
  };
}

function toConflict(state: LocalDoodleHistoryState): LocalDoodleHistoryState {
  return {
    ...state,
    errorReason: 'stale-revision',
    pendingSave: undefined,
    state: 'conflict',
  };
}

function trimPast(past: readonly DoodleSnapshot[]) {
  return past.slice(-localDoodleHistoryLimit);
}

function readOnlyReason(access: DoodleAccess): DoodleErrorReason {
  if (access.zineStatus === 'completed') {
    return 'completed';
  }
  if (access.leaseStatus !== 'confirmed') {
    return 'lease-unavailable';
  }
  if (access.lockStatus !== 'mine') {
    return access.lockStatus === 'unknown' ? 'lock-unavailable' : 'lock-lost';
  }
  return 'screen-unavailable';
}

function sameSnapshot(left: DoodleSnapshot, right: DoodleSnapshot) {
  return (
    // Designs are made in one key order (createPageDesign), so text compares them.
    JSON.stringify(left.design) === JSON.stringify(right.design) &&
    left.doodleLayer.strokes.length === right.doodleLayer.strokes.length &&
    left.doodleLayer.strokes.every(
      (stroke, index) => stroke.strokeId === right.doodleLayer.strokes[index]?.strokeId,
    ) &&
    left.bundledStickerPlacements.length === right.bundledStickerPlacements.length &&
    left.bundledStickerPlacements.every((placement, index) => {
      const other = right.bundledStickerPlacements[index];
      return placement.placementId === other?.placementId && placement.stickerId === other.stickerId &&
        placement.x === other.x && placement.y === other.y && placement.scale === other.scale &&
        placement.rotationDegrees === other.rotationDegrees && placement.zOrder === other.zOrder &&
        placement.ink === other.ink && placement.text === other.text;
    })
  );
}
