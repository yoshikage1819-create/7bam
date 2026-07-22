import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  doodleMock,
  type DoodleLockStatus,
  type DoodleToolState,
  type LocalDoodleLayer,
} from '../mocks/doodle';
import { prototypeTokens } from '../theme/tokens';

type DoodleToolProps = {
  layer: LocalDoodleLayer;
  lockStatus: DoodleLockStatus;
  onAddProvisionalStroke?: () => void;
  onClearLayer?: () => void;
  onDiscardFailure?: () => void;
  onPreviewFailure?: () => void;
  onRedo?: () => void;
  onRetry?: () => void;
  onSave?: () => void;
  onStartDrawing?: () => void;
  onUndo?: () => void;
  presentationState: DoodleToolState;
};

export function DoodleTool({
  layer,
  lockStatus,
  onAddProvisionalStroke,
  onClearLayer,
  onDiscardFailure,
  onPreviewFailure,
  onRedo,
  onRetry,
  onSave,
  onStartDrawing,
  onUndo,
  presentationState,
}: DoodleToolProps) {
  const canEdit = lockStatus === 'mine' && presentationState !== 'read-only';
  const state = canEdit ? presentationState : 'read-only';
  const isSaving = state === 'saving';
  const canUndo = canEdit && !isSaving && layer.undoStack.length > 0;
  const canRedo = canEdit && !isSaving && layer.redoStack.length > 0;
  const canClear = canEdit && !isSaving && layer.strokes.length > 0;

  return (
    <View
      style={styles.container}
      testID="editor-page-local-doodle-layer"
    >
      <View
        accessibilityLabel="Page-local Doodle layer"
        accessibilityRole="summary"
        accessible
      >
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
        accessibilityRole={isSaving ? 'progressbar' : 'text'}
        accessible
        style={styles.state}
        testID={`doodle-state-${state}`}
      >
        <Text style={styles.stateLabel}>State: {state}</Text>
        {isSaving ? (
          <Text style={styles.stateDescription}>
            Saving is a local mock state. Editing controls are disabled to prevent duplicate operations.
          </Text>
        ) : null}
      </View>

      <View
        accessibilityLabel={`Page-local provisional layer with ${layer.strokes.length} local mock stroke${layer.strokes.length === 1 ? '' : 's'}.`}
        accessibilityRole="image"
        accessible
        style={styles.overlay}
        testID="doodle-provisional-overlay"
      >
        {layer.strokes.map((stroke, index) => (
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
          onDiscardFailure={onDiscardFailure}
          onRetry={onRetry}
        />
      ) : state === 'read-only' ? (
        <Text style={styles.readOnlyDescription} testID="doodle-read-only-reason">
          {doodleMock.readOnlyDescriptions[lockStatus]}
        </Text>
      ) : (
        <>
          <View accessibilityRole="toolbar" style={styles.toolbar} testID="doodle-controls">
            <DoodleButton
              disabled={!canUndo}
              disabledReason={
                isSaving
                  ? 'Undo is unavailable while the local mock is saving.'
                  : 'Undo is unavailable because there is no local Doodle operation to undo.'
              }
              label="Undo"
              onPress={canUndo ? onUndo : undefined}
              testID="doodle-undo"
            />
            <DoodleButton
              disabled={!canRedo}
              disabledReason={
                isSaving
                  ? 'Redo is unavailable while the local mock is saving.'
                  : 'Redo is unavailable because there is no local Doodle operation to redo.'
              }
              label="Redo"
              onPress={canRedo ? onRedo : undefined}
              testID="doodle-redo"
            />
            <DoodleButton
              disabled={!canClear}
              disabledReason={
                isSaving
                  ? 'Clear layer is unavailable while the local mock is saving.'
                  : 'Clear layer is unavailable because the local Doodle layer is empty.'
              }
              label="Clear Doodle layer"
              onPress={canClear ? onClearLayer : undefined}
              testID="doodle-clear-layer"
            />
          </View>

          {state === 'drawing' ? (
            <View style={styles.actionRow}>
              <DoodleButton
                disabled={isSaving}
                disabledReason="Local mock strokes cannot be added while saving."
                label="Add provisional local stroke"
                onPress={isSaving ? undefined : onAddProvisionalStroke}
                testID="doodle-add-provisional-stroke"
              />
              <DoodleButton
                disabled={isSaving}
                disabledReason="Local mock save cannot start while saving."
                label="Save local mock"
                onPress={isSaving ? undefined : onSave}
                testID="doodle-save"
              />
            </View>
          ) : (
            <View style={styles.actionRow}>
              <DoodleButton
                disabled={!canEdit || isSaving}
                disabledReason="A confirmed lock is required before the local Doodle mock can start."
                label="Start local mock stroke"
                onPress={canEdit && !isSaving ? onStartDrawing : undefined}
                testID="doodle-start"
              />
              <DoodleButton
                disabled={!canEdit || isSaving}
                disabledReason="A confirmed lock is required before a local failure state can be previewed."
                label="Preview local save failure"
                onPress={canEdit && !isSaving ? onPreviewFailure : undefined}
                testID="doodle-preview-failure"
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
  onDiscardFailure,
  onRetry,
}: {
  canEdit: boolean;
  onDiscardFailure?: () => void;
  onRetry?: () => void;
}) {
  return (
    <View
      style={styles.failure}
      testID="doodle-failed"
    >
      <View
        accessibilityLabel={doodleMock.failed.accessibilityLabel}
        accessibilityRole="alert"
        accessible
      >
        <Text style={styles.failureTitle}>Local save failed</Text>
        <Text style={styles.stateDescription}>{doodleMock.failed.description}</Text>
      </View>
      <View style={styles.actionRow}>
        <DoodleButton
          disabled={!canEdit}
          disabledReason="Retry is unavailable because this Page is read-only."
          hint={doodleMock.failed.retryAccessibilityHint}
          label="Retry local mock"
          onPress={canEdit ? onRetry : undefined}
          testID="doodle-retry"
        />
        <DoodleButton
          disabled={!canEdit}
          disabledReason="Discard is unavailable because this Page is read-only."
          hint={doodleMock.failed.discardAccessibilityHint}
          label="Discard local mock"
          onPress={canEdit ? onDiscardFailure : undefined}
          testID="doodle-discard"
        />
      </View>
    </View>
  );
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
    <Pressable
      accessibilityHint={disabled ? disabledReason : hint}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled ? styles.buttonDisabled : null]}
      testID={testID}
    >
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

const { color, radius, space, type } = prototypeTokens;

const styles = StyleSheet.create({
  container: {
    borderColor: color.textPrimary,
    borderRadius: radius.action,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: space.lg,
    padding: space.md,
  },
  heading: { color: color.textPrimary, ...type.stateTitle },
  description: { color: color.textSecondary, marginTop: space.xs, ...type.body },
  pen: {
    borderColor: color.textPrimary,
    borderRadius: radius.action,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: space.md,
    padding: space.sm,
  },
  penLabel: { color: color.textPrimary, ...type.action },
  penDescription: { color: color.textSecondary, marginTop: space.xs, ...type.context },
  state: { marginTop: space.md },
  stateLabel: { color: color.textPrimary, ...type.action },
  stateDescription: { color: color.textSecondary, marginTop: space.xs, ...type.body },
  overlay: {
    backgroundColor: color.onActionPrimary,
    borderColor: color.textPrimary,
    borderRadius: radius.action,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 116,
    marginTop: space.md,
    overflow: 'hidden',
    padding: space.md,
  },
  overlayLabel: { color: color.textSecondary, ...type.context },
  stroke: {
    backgroundColor: color.textPrimary,
    height: 3,
    left: space.lg,
    opacity: 0.72,
    position: 'absolute',
    width: '56%',
  },
  strokeForward: { top: 48, transform: [{ rotate: '-13deg' }] },
  strokeBackward: { top: 78, transform: [{ rotate: '11deg' }] },
  toolbar: { gap: space.sm, marginTop: space.md },
  actionRow: { gap: space.sm, marginTop: space.md },
  button: {
    alignItems: 'center',
    backgroundColor: color.textPrimary,
    borderRadius: radius.action,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  buttonDisabled: { opacity: 0.45 },
  buttonLabel: { color: color.onActionPrimary, textAlign: 'center', ...type.body },
  failure: { marginTop: space.md },
  failureTitle: { color: color.textPrimary, ...type.action },
  readOnlyDescription: { color: color.textSecondary, marginTop: space.md, ...type.body },
});
