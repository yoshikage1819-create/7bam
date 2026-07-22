import type {
  DoodleLockStatus,
  DoodleToolState,
} from './doodle';
import type { EditorScreenStatus } from './editor';
import {
  createEmptyPageDoodleLayer,
  createPageDoodleLayer,
  validateDoodleStroke,
  validatePageDoodleLayer,
  type DoodleStroke,
  type PageDoodleLayer,
} from '../doodle/strokeSchema.ts';

export const localDoodleHistoryLimit = 20;

export type DoodleSnapshot = PageDoodleLayer;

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
  snapshot = createEmptyPageDoodleLayer(),
}: {
  access?: DoodleAccess;
  expectedRevision?: number;
  snapshot?: DoodleSnapshot;
} = {}): LocalDoodleHistoryState {
  const validatedSnapshot = validatePageDoodleLayer(snapshot)
    ? snapshot
    : createEmptyPageDoodleLayer();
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
    state.present.strokes.some(({ strokeId }) => strokeId === stroke.strokeId)
  ) {
    return state;
  }

  const nextSnapshot = createPageDoodleLayer([...state.present.strokes, stroke]);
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

function clear(state: LocalDoodleHistoryState): LocalDoodleHistoryState {
  if (state.state !== 'idle' || !canMutateDoodle(state) || state.present.strokes.length === 0) {
    return state;
  }

  return commitSnapshot(state, createEmptyPageDoodleLayer());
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
    !validatePageDoodleLayer(action.latestSnapshot)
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
  if (state.state !== 'conflict' || !validatePageDoodleLayer(action.latestSnapshot)) {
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
  if (!validatePageDoodleLayer(present) || sameSnapshot(state.present, present)) {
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
    left.strokes.length === right.strokes.length &&
    left.strokes.every(
      (stroke, index) => stroke.strokeId === right.strokes[index]?.strokeId,
    )
  );
}
