import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  visionCutoutClient,
  visionCutoutFixtureIds,
  type VisionCutoutFixtureId,
  type VisionCutoutNativeResult,
} from '../../modules/vision-cutout';
import {
  canStartVisionCutout,
  createVisionCutoutUnmountPlan,
  initialVisionCutoutPrototypeState,
  reduceVisionCutoutPrototype,
  validateVisionCutoutSucceededResult,
  type VisionCutoutPrototypeAction,
} from '../prototypes/visionCutoutState';
import { prototypeTokens } from '../theme/tokens';

type VisionCutoutPrototypeScreenProps = {
  onBack: () => void;
};

let prototypeJobSequence = 0;

export function VisionCutoutPrototypeScreen({
  onBack,
}: VisionCutoutPrototypeScreenProps) {
  const [state, reactDispatch] = useReducer(
    reduceVisionCutoutPrototype,
    initialVisionCutoutPrototypeState,
  );
  const stateRef = useRef(state);
  const mountedRef = useRef(true);

  const dispatch = useCallback((action: VisionCutoutPrototypeAction) => {
    stateRef.current = reduceVisionCutoutPrototype(stateRef.current, action);
    reactDispatch(action);
  }, []);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(
    () => () => {
      mountedRef.current = false;
      const plan = createVisionCutoutUnmountPlan(stateRef.current);
      if (plan.cancelJobId) {
        void visionCutoutClient.cancel(plan.cancelJobId);
      }
      if (plan.cleanupJobId) {
        void visionCutoutClient.cleanup(plan.cleanupJobId);
      }
    },
    [],
  );

  const handleCheckCapability = useCallback(async () => {
    dispatch({ type: 'check-capability' });
    try {
      const capability = await visionCutoutClient.getCapability();
      if (mountedRef.current) {
        dispatch({ capability, type: 'capability-result' });
      }
    } catch {
      if (mountedRef.current) {
        dispatch({ errorCode: 'capability-check-failed', type: 'operation-failed' });
      }
    }
  }, [dispatch]);

  const handleSelectFixture = useCallback(
    (fixtureId: VisionCutoutFixtureId) => {
      dispatch({ fixtureId, type: 'select-fixture' });
    },
    [dispatch],
  );

  const handleRun = useCallback(async () => {
    const current = stateRef.current;
    if (!canStartVisionCutout(current)) return;
    prototypeJobSequence += 1;
    const jobId = `prototype-cutout-${Date.now().toString(36)}-${prototypeJobSequence.toString(36)}`;
    const fixtureId = current.selectedFixtureId;
    dispatch({ jobId, type: 'start' });

    try {
      const result = await visionCutoutClient.startSyntheticCutout(fixtureId, jobId);
      const latest = stateRef.current;
      const acceptedSuccess = result.status === 'succeeded' &&
        validateVisionCutoutSucceededResult(result, jobId, fixtureId);
      if (
        !mountedRef.current ||
        latest.activeJobId !== jobId ||
        latest.status === 'cancelling' ||
        !acceptedSuccess
      ) {
        await visionCutoutClient.cleanup(jobId);
      }
      if (mountedRef.current) {
        dispatch({ jobId, result, type: 'native-result' });
      }
    } catch {
      if (mountedRef.current) {
        dispatch({ errorCode: 'native-call-failed', jobId, type: 'operation-failed' });
      }
    }
  }, [dispatch]);

  const handleCancel = useCallback(async () => {
    const jobId = stateRef.current.activeJobId;
    if (!jobId || stateRef.current.status !== 'processing') return;
    dispatch({ type: 'cancel-requested' });
    try {
      const result = await visionCutoutClient.cancel(jobId);
      if (mountedRef.current) {
        dispatch({ jobId, result, type: 'native-result' });
      }
    } catch {
      if (mountedRef.current) {
        dispatch({ errorCode: 'cancel-request-failed', jobId, type: 'operation-failed' });
      }
    }
  }, [dispatch]);

  const handleCleanup = useCallback(async () => {
    const jobId = stateRef.current.result?.jobId;
    if (!jobId || !stateRef.current.result?.outputLocalUri ||
        stateRef.current.status === 'processing' || stateRef.current.status === 'cancelling') return;
    try {
      const result = await visionCutoutClient.cleanup(jobId);
      if (mountedRef.current) {
        if (result.status === 'cleaned') {
          dispatch({ jobId, type: 'cleanup-completed' });
        } else {
          dispatch({ errorCode: 'cleanup-failed', jobId, type: 'operation-failed' });
        }
      }
    } catch {
      if (mountedRef.current) {
        dispatch({ errorCode: 'cleanup-failed', jobId, type: 'operation-failed' });
      }
    }
  }, [dispatch]);

  const handleBack = useCallback(() => {
    onBack();
  }, [onBack]);

  const result = state.result;
  const runDisabled = !canStartVisionCutout(state);
  const cancelDisabled = state.status !== 'processing';
  const cleanupDisabled = !result?.outputLocalUri ||
    state.status === 'processing' || state.status === 'cancelling';
  const capabilityCheckDisabled = state.status === 'checking' ||
    state.status === 'processing' || state.status === 'cancelling' || state.status === 'succeeded';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>
            Apple Vision cutout prototype
          </Text>
          <Text style={styles.prototypeNotice}>
            Synthetic fixture only. Not M4-DS-05 product UI or a quality gate result.
          </Text>
        </View>

        <View accessible accessibilityRole="summary" style={styles.panel}>
          <Text style={styles.sectionTitle}>Capability and state</Text>
          <Text style={styles.body}>Status: {state.status}</Text>
          <Text style={styles.body}>
            Native module: {state.capability?.nativeModuleAvailable ? 'available' : 'not confirmed'}
          </Text>
          <Text style={styles.body}>
            iOS 17 Vision: {state.capability?.supported ? 'supported' : 'not confirmed or unsupported'}
          </Text>
          {state.errorCode ? <Text style={styles.error}>Reason: {state.errorCode}</Text> : null}
        </View>

        <PrototypeButton
          accessibilityHint="Checks whether the optional local module and iOS 17 Vision API are available."
          accessibilityLabel="Check cutout prototype capability"
          disabled={capabilityCheckDisabled}
          label="Check capability"
          onPress={handleCheckCapability}
        />

        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Synthetic fixture</Text>
          {visionCutoutFixtureIds.map((fixtureId) => (
            <Pressable
              accessibilityHint="Selects a code-generated fixture. It does not access the Photo Library."
              accessibilityLabel={`Select synthetic fixture ${fixtureId}`}
              accessibilityRole="button"
              accessibilityState={{
                disabled: state.status === 'processing' || state.status === 'cancelling',
                selected: state.selectedFixtureId === fixtureId,
              }}
              disabled={state.status === 'processing' || state.status === 'cancelling'}
              key={fixtureId}
              onPress={() => handleSelectFixture(fixtureId)}
              style={({ pressed }) => [
                styles.fixtureButton,
                state.selectedFixtureId === fixtureId && styles.fixtureSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.fixtureLabel}>
                {state.selectedFixtureId === fixtureId ? 'Selected: ' : ''}{fixtureId}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.actions}>
          <PrototypeButton
            accessibilityHint={runDisabled ? 'Check capability first, or wait for the active job to finish.' : 'Runs Apple Vision using only the selected synthetic fixture.'}
            accessibilityLabel="Run synthetic cutout prototype"
            disabled={runDisabled}
            label="Run"
            onPress={handleRun}
          />
          <PrototypeButton
            accessibilityHint={cancelDisabled ? 'There is no running job to cancel.' : 'Requests Vision cancellation and suppresses any late result.'}
            accessibilityLabel="Cancel synthetic cutout job"
            disabled={cancelDisabled}
            label="Cancel"
            onPress={handleCancel}
          />
          <PrototypeButton
            accessibilityHint={cleanupDisabled ? 'There is no successful prototype output to remove.' : 'Deletes the private temporary PNG without creating a Sticker Asset.'}
            accessibilityLabel="Clean up temporary cutout output"
            disabled={cleanupDisabled}
            label="Cleanup"
            onPress={handleCleanup}
          />
        </View>

        {result ? <ResultSummary result={result} /> : null}
        {result?.outputLocalUri ? (
          <Image
            accessible={false}
            resizeMode="contain"
            source={{ uri: result.outputLocalUri }}
            style={styles.preview}
          />
        ) : null}

        <PrototypeButton
          accessibilityHint="Leaves the isolated prototype and returns to the existing Editor local mock."
          accessibilityLabel="Close Apple Vision cutout prototype"
          disabled={false}
          label="Back to Editor mock"
          onPress={handleBack}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function ResultSummary({ result }: { result: VisionCutoutNativeResult }) {
  return (
    <View accessible accessibilityRole="summary" style={styles.panel}>
      <Text style={styles.sectionTitle}>Prototype result metadata</Text>
      <Text style={styles.body}>Fixture: {result.fixtureId ?? 'none'}</Text>
      <Text style={styles.body}>Duration: {result.durationMs} ms</Text>
      <Text style={styles.body}>
        Input: {formatDimensions(result.inputWidth, result.inputHeight)}
      </Text>
      <Text style={styles.body}>
        Output: {formatDimensions(result.outputWidth, result.outputHeight)}
      </Text>
      <Text style={styles.body}>Output bytes: {result.outputBytes ?? 'none'}</Text>
      <Text style={styles.body}>MIME: {result.mime ?? 'none'}</Text>
      <Text style={styles.body}>Alpha: {result.alpha === true ? 'yes' : 'not confirmed'}</Text>
    </View>
  );
}

function formatDimensions(width?: number, height?: number) {
  return width && height ? `${width} x ${height}` : 'none';
}

type PrototypeButtonProps = {
  accessibilityHint: string;
  accessibilityLabel: string;
  disabled: boolean;
  label: string;
  onPress: () => void;
};

function PrototypeButton({
  accessibilityHint,
  accessibilityLabel,
  disabled,
  label,
  onPress,
}: PrototypeButtonProps) {
  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: prototypeTokens.color.todayThemeSurface,
    flex: 1,
  },
  content: {
    gap: prototypeTokens.space.md,
    padding: prototypeTokens.space.lg,
    paddingBottom: prototypeTokens.space.xl,
  },
  heading: {
    gap: prototypeTokens.space.sm,
  },
  title: {
    ...prototypeTokens.type.stateTitle,
    color: prototypeTokens.color.textPrimary,
  },
  prototypeNotice: {
    ...prototypeTokens.type.body,
    color: prototypeTokens.color.textSecondary,
  },
  panel: {
    borderColor: prototypeTokens.color.textSecondary,
    borderRadius: prototypeTokens.radius.action,
    borderWidth: 1,
    gap: prototypeTokens.space.xs,
    padding: prototypeTokens.space.md,
  },
  sectionTitle: {
    ...prototypeTokens.type.action,
    color: prototypeTokens.color.textPrimary,
  },
  body: {
    ...prototypeTokens.type.body,
    color: prototypeTokens.color.textPrimary,
  },
  error: {
    ...prototypeTokens.type.body,
    color: prototypeTokens.color.textPrimary,
    fontWeight: '700',
  },
  fixtureButton: {
    borderColor: prototypeTokens.color.textSecondary,
    borderRadius: prototypeTokens.radius.action,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: prototypeTokens.space.md,
  },
  fixtureSelected: {
    borderColor: prototypeTokens.color.actionPrimary,
    borderWidth: 3,
  },
  fixtureLabel: {
    ...prototypeTokens.type.body,
    color: prototypeTokens.color.textPrimary,
  },
  actions: {
    gap: prototypeTokens.space.sm,
  },
  action: {
    alignItems: 'center',
    backgroundColor: prototypeTokens.color.actionPrimary,
    borderRadius: prototypeTokens.radius.action,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: prototypeTokens.space.md,
  },
  actionLabel: {
    ...prototypeTokens.type.action,
    color: prototypeTokens.color.onActionPrimary,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    backgroundColor: prototypeTokens.color.actionPressed,
  },
  preview: {
    backgroundColor: 'transparent',
    height: 280,
    width: '100%',
  },
});
