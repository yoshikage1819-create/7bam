import { Pressable, StyleSheet, Text, View } from 'react-native';

import { doodleMock } from '../mocks/doodle';
import {
  canEditAccess,
  isDoodleDirty,
  type LocalDoodleHistoryState,
} from '../mocks/doodleHistory';
import { prototypeTokens } from '../theme/tokens';

type DoodleToolProps = {
  history: LocalDoodleHistoryState;
  onAcknowledgeSave?: () => void;
  onAddProvisionalStroke?: () => void;
  onAdoptLatest?: () => void;
  onClearLayer?: () => void;
  onDiscardLocalChanges?: () => void;
  onPreviewFailure?: () => void;
  onPreviewLockLoss?: () => void;
  onPreviewStaleAcknowledgement?: () => void;
  onRecoverLock?: () => void;
  onRedo?: () => void;
  onRetryConflict?: () => void;
  onRetryFailure?: () => void;
  onSave?: () => void;
  onStartDrawing?: () => void;
  onUndo?: () => void;
};

export function DoodleTool({
  history,
  onAcknowledgeSave,
  onAddProvisionalStroke,
  onAdoptLatest,
  onClearLayer,
  onDiscardLocalChanges,
  onPreviewFailure,
  onPreviewLockLoss,
  onPreviewStaleAcknowledgement,
  onRecoverLock,
  onRedo,
  onRetryConflict,
  onRetryFailure,
  onSave,
  onStartDrawing,
  onUndo,
}: DoodleToolProps) {
  const state = history.state;
  const canEdit = canEditAccess(history.access);
  const canChangeLayer = canEdit && state === 'idle';
  const canUndo = canChangeLayer && history.past.length > 0;
  const canRedo = canChangeLayer && history.future.length > 0;
  const canClear = canChangeLayer && history.present.length > 0;
  const canSave = canChangeLayer && isDoodleDirty(history);
  const disabledReason = getDisabledReason(history);

  return (
    <View style={styles.container} testID="editor-page-local-doodle-layer">
      <View accessibilityLabel="Page-local Doodle layer" accessibilityRole="summary" accessible>
        <Text accessibilityRole="header" style={styles.heading}>
          Doodle layer
        </Text>
        <Text style={styles.description}>
          Provisional local mock overlay inside the current Page. It is not a Doodle Asset or Placement.
        </Text>
      </View>

      <View
        accessibilityLabel={doodleMock.fixedPen.accessibilityLabel}
        accessibilityRole="text"
        accessible
        style={styles.pen}
        testID="doodle-fixed-pen"
      >
        <Text style={styles.penLabel}>{doodleMock.fixedPen.label}</Text>
        <Text style={styles.penDescription}>One beta pen</Text>
      </View>

      <View
        accessibilityLabel={`Doodle state: ${state}. Local mock only.`}
        accessibilityLiveRegion="polite"
        accessibilityRole={state === 'saving' ? 'progressbar' : 'text'}
        accessible
        style={styles.state}
        testID={`doodle-state-${state}`}
      >
        <Text style={styles.stateLabel}>State: {state}</Text>
        <Text style={styles.stateDescription}>
          Expected local revision: {history.expectedRevision}. {isDoodleDirty(history) ? 'Unsaved local changes.' : 'Matches the last local mock acknowledgement.'}
        </Text>
        {state === 'saving' ? (
          <Text style={styles.stateDescription}>
            Saving is a local mock request with its captured expected revision. Editing controls are disabled until its acknowledgement resolves.
          </Text>
        ) : null}
      </View>

      <View
        accessibilityLabel={`Page-local provisional layer with ${history.present.length} local mock stroke${history.present.length === 1 ? '' : 's'}.`}
        accessibilityRole="image"
        accessible
        style={styles.overlay}
        testID="doodle-provisional-overlay"
      >
        {history.present.map((stroke, index) => (
          <View
            key={stroke.id}
            accessibilityLabel={stroke.label}
            style={[styles.stroke, index % 2 === 0 ? styles.strokeForward : styles.strokeBackward]}
          />
        ))}
        <Text style={styles.overlayLabel}>Provisional local mock layer</Text>
      </View>

      {state === 'failed' ? (
        <DoodleFailureActions
          canEdit={canEdit}
          onDiscardLocalChanges={onDiscardLocalChanges}
          onRetryFailure={onRetryFailure}
        />
      ) : state === 'conflict' ? (
        <DoodleConflictActions
          canEdit={canEdit}
          onAdoptLatest={onAdoptLatest}
          onRetryConflict={onRetryConflict}
        />
      ) : state === 'read-only' ? (
        <DoodleReadOnlyState
          history={history}
          onRecoverLock={onRecoverLock}
        />
      ) : state === 'saving' ? (
        <View style={styles.actionRow} testID="doodle-saving-actions">
          <DoodleButton
            disabled={false}
            disabledReason=""
            hint="Acknowledge the current local mock request once with its captured expected revision. This does not contact a Server."
            label="Acknowledge local mock save"
            onPress={onAcknowledgeSave}
            testID="doodle-acknowledge-save"
          />
          <DoodleButton
            disabled={false}
            disabledReason=""
            hint="Preview a stale expected revision acknowledgement. It enters conflict without saving or automatically merging changes."
            label="Preview stale acknowledgement"
            onPress={onPreviewStaleAcknowledgement}
            testID="doodle-preview-stale-acknowledgement"
          />
        </View>
      ) : (
        <>
          <View accessibilityRole="toolbar" style={styles.toolbar} testID="doodle-controls">
            <DoodleButton
              disabled={!canUndo}
              disabledReason={disabledReason ?? 'Undo is unavailable because there is no completed local Doodle operation to undo.'}
              label="Undo"
              onPress={canUndo ? onUndo : undefined}
              testID="doodle-undo"
            />
            <DoodleButton
              disabled={!canRedo}
              disabledReason={disabledReason ?? 'Redo is unavailable because there is no local Doodle operation to redo.'}
              label="Redo"
              onPress={canRedo ? onRedo : undefined}
              testID="doodle-redo"
            />
            <DoodleButton
              disabled={!canClear}
              disabledReason={disabledReason ?? 'Clear Doodle layer is unavailable because the local Doodle layer is empty.'}
              label="Clear Doodle layer"
              onPress={canClear ? onClearLayer : undefined}
              testID="doodle-clear-layer"
            />
          </View>

          {state === 'drawing' ? (
            <View style={styles.actionRow}>
              <DoodleButton
                disabled={!canEdit}
                disabledReason={disabledReason ?? 'The local mock stroke cannot be completed.'}
                label="Complete provisional local stroke"
                onPress={canEdit ? onAddProvisionalStroke : undefined}
                testID="doodle-add-provisional-stroke"
              />
            </View>
          ) : (
            <View style={styles.actionRow}>
              <DoodleButton
                disabled={!canEdit}
                disabledReason={disabledReason ?? 'A confirmed lock is required before the local Doodle mock can start.'}
                label="Start local mock stroke"
                onPress={canEdit ? onStartDrawing : undefined}
                testID="doodle-start"
              />
              <DoodleButton
                disabled={!canSave}
                disabledReason={disabledReason ?? 'Save local mock is unavailable because there are no unsaved local Doodle changes.'}
                label="Save local mock"
                onPress={canSave ? onSave : undefined}
                testID="doodle-save"
              />
              <DoodleButton
                disabled={!canSave}
                disabledReason={disabledReason ?? 'A local unsaved change is required before local save failure can be previewed.'}
                label="Preview local save failure"
                onPress={canSave ? onPreviewFailure : undefined}
                testID="doodle-preview-failure"
              />
              <DoodleButton
                disabled={!canSave}
                disabledReason={disabledReason ?? 'A local unsaved change is required before stale acknowledgement can be previewed.'}
                label="Preview local revision conflict"
                onPress={canSave ? onPreviewStaleAcknowledgement : undefined}
                testID="doodle-preview-conflict"
              />
              <DoodleButton
                disabled={!canEdit}
                disabledReason={disabledReason ?? 'A confirmed lock is required before local lock loss can be previewed.'}
                label="Preview local lock loss"
                onPress={canEdit ? onPreviewLockLoss : undefined}
                testID="doodle-preview-lock-loss"
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}

function DoodleFailureActions({
  canEdit,
  onDiscardLocalChanges,
  onRetryFailure,
}: {
  canEdit: boolean;
  onDiscardLocalChanges?: () => void;
  onRetryFailure?: () => void;
}) {
  return (
    <View style={styles.failure} testID="doodle-failed">
      <View accessibilityLabel={doodleMock.failed.accessibilityLabel} accessibilityRole="alert" accessible>
        <Text style={styles.failureTitle}>Local save failed</Text>
        <Text style={styles.stateDescription}>{doodleMock.failed.description}</Text>
      </View>
      <View style={styles.actionRow}>
        <DoodleButton disabled={!canEdit} disabledReason="Retry is unavailable because this Page is read-only." hint={doodleMock.failed.retryAccessibilityHint} label="Retry local mock" onPress={canEdit ? onRetryFailure : undefined} testID="doodle-retry" />
        <DoodleButton disabled={!canEdit} disabledReason="Discard is unavailable because this Page is read-only." hint={doodleMock.failed.discardAccessibilityHint} label="Discard local changes" onPress={canEdit ? onDiscardLocalChanges : undefined} testID="doodle-discard" />
      </View>
    </View>
  );
}

function DoodleConflictActions({
  canEdit,
  onAdoptLatest,
  onRetryConflict,
}: {
  canEdit: boolean;
  onAdoptLatest?: () => void;
  onRetryConflict?: () => void;
}) {
  return (
    <View style={styles.failure} testID="doodle-conflict">
      <View accessibilityLabel={doodleMock.conflict.accessibilityLabel} accessibilityRole="alert" accessible>
        <Text style={styles.failureTitle}>Local revision conflict</Text>
        <Text style={styles.stateDescription}>{doodleMock.conflict.description}</Text>
      </View>
      <View style={styles.actionRow}>
        <DoodleButton disabled={!canEdit} disabledReason="Retry is unavailable because this Page is read-only." hint={doodleMock.conflict.retryAccessibilityHint} label="Retry matching local revision" onPress={canEdit ? onRetryConflict : undefined} testID="doodle-conflict-retry" />
        <DoodleButton disabled={!canEdit} disabledReason="Adopt latest is unavailable because this Page is read-only." hint={doodleMock.conflict.discardAccessibilityHint} label="Adopt latest and discard local changes" onPress={canEdit ? onAdoptLatest : undefined} testID="doodle-adopt-latest" />
      </View>
    </View>
  );
}

function DoodleReadOnlyState({
  history,
  onRecoverLock,
}: {
  history: LocalDoodleHistoryState;
  onRecoverLock?: () => void;
}) {
  const canRecover = history.errorReason === 'lock-lost' && history.access.zineStatus !== 'completed';
  return (
    <View style={styles.failure} testID="doodle-read-only">
      <Text style={styles.readOnlyDescription} testID="doodle-read-only-reason">
        {readOnlyDescription(history)}
      </Text>
      {canRecover ? (
        <DoodleButton
          disabled={false}
          disabledReason=""
          hint="Checks the local fixture revision against the expected revision. A mismatch enters conflict and requires latest adoption; no automatic merge occurs."
          label="Recover local mock after lock loss"
          onPress={onRecoverLock}
          testID="doodle-recover-lock"
        />
      ) : null}
    </View>
  );
}

function getDisabledReason(history: LocalDoodleHistoryState) {
  if (history.state === 'saving') return 'Doodle controls are unavailable while the local mock is saving.';
  if (history.state === 'conflict') return 'Doodle controls are unavailable until the local revision conflict is resolved.';
  if (history.state === 'read-only') return readOnlyDescription(history);
  if (history.state === 'drawing') return 'Finish the current provisional local mock stroke before changing Doodle history.';
  return undefined;
}

function readOnlyDescription(history: LocalDoodleHistoryState) {
  switch (history.errorReason) {
    case 'completed': return doodleMock.readOnlyDescriptions.completed;
    case 'lease-unavailable': return 'The local mock lease cannot be confirmed, so Doodle is read-only and unsaved work is not reported as saved.';
    case 'lock-lost': return 'The Page lock was lost in this local mock. Doodle is read-only; unsaved changes remain unsaved until recovery confirms the expected revision.';
    case 'lock-unavailable': return doodleMock.readOnlyDescriptions.unknown;
    case 'screen-unavailable': return 'The outer Editor screen is not ready, so Doodle is read-only.';
    default: return doodleMock.readOnlyDescriptions[history.access.lockStatus];
  }
}

function DoodleButton({
  disabled,
  disabledReason,
  hint,
  label,
  onPress,
  testID,
}: {
  disabled: boolean;
  disabledReason: string;
  hint?: string;
  label: string;
  onPress?: () => void;
  testID: string;
}) {
  return (
    <Pressable accessibilityHint={disabled ? disabledReason : hint} accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.button, disabled ? styles.buttonDisabled : null]} testID={testID}>
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  container: { borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: StyleSheet.hairlineWidth, marginTop: space.lg, padding: space.md },
  heading: { color: color.textPrimary, ...type.stateTitle },
  description: { color: color.textSecondary, marginTop: space.xs, ...type.body },
  pen: { borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: StyleSheet.hairlineWidth, marginTop: space.md, padding: space.sm },
  penLabel: { color: color.textPrimary, ...type.action },
  penDescription: { color: color.textSecondary, marginTop: space.xs, ...type.context },
  state: { marginTop: space.md },
  stateLabel: { color: color.textPrimary, ...type.action },
  stateDescription: { color: color.textSecondary, marginTop: space.xs, ...type.body },
  overlay: { backgroundColor: color.onActionPrimary, borderColor: color.textPrimary, borderRadius: radius.action, borderWidth: StyleSheet.hairlineWidth, minHeight: 116, marginTop: space.md, overflow: 'hidden', padding: space.md },
  overlayLabel: { color: color.textSecondary, ...type.context },
  stroke: { backgroundColor: color.textPrimary, height: 3, left: space.lg, opacity: 0.72, position: 'absolute', width: '56%' },
  strokeForward: { top: 48, transform: [{ rotate: '-13deg' }] },
  strokeBackward: { top: 78, transform: [{ rotate: '11deg' }] },
  toolbar: { gap: space.sm, marginTop: space.md },
  actionRow: { gap: space.sm, marginTop: space.md },
  button: { alignItems: 'center', backgroundColor: color.textPrimary, borderRadius: radius.action, justifyContent: 'center', minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm },
  buttonDisabled: { opacity: 0.45 },
  buttonLabel: { color: color.onActionPrimary, textAlign: 'center', ...type.body },
  failure: { marginTop: space.md },
  failureTitle: { color: color.textPrimary, ...type.action },
  readOnlyDescription: { color: color.textSecondary, marginTop: space.md, ...type.body },
});
