import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AppState,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AppStateStatus,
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

type ColdWarmLabel = 'cold-first-run' | 'warm-subsequent';

type LifecycleEvidence = {
  activeJobId?: string;
  appState: AppStateStatus;
  at: string;
  eventId: string;
  kind: 'app-state' | 'memory-warning';
  memoryWarningCount: number;
};

type RunEvidence = {
  cleanupResult?: VisionCutoutNativeResult;
  coldWarmLabel: ColdWarmLabel;
  fixtureId: VisionCutoutFixtureId;
  jobId: string;
  jsFinishedAt: string;
  jsStartedAt: string;
  lifecycleEventIds: string[];
  memoryWarningCountAfter: number;
  memoryWarningCountBefore: number;
  promiseRejected: boolean;
  result?: VisionCutoutNativeResult;
  sequence: number;
};

let prototypeJobSequence = 0;
const checkerboardCells = Array.from({ length: 8 }, (_, index) => index);

export function VisionCutoutPrototypeScreen({
  onBack,
}: VisionCutoutPrototypeScreenProps) {
  const [state, reactDispatch] = useReducer(
    reduceVisionCutoutPrototype,
    initialVisionCutoutPrototypeState,
  );
  const [batchRunning, setBatchRunning] = useState(false);
  const [lifecycleEvents, setLifecycleEvents] = useState<LifecycleEvidence[]>([]);
  const [memoryWarningCount, setMemoryWarningCount] = useState(0);
  const [runHistory, setRunHistory] = useState<RunEvidence[]>([]);
  const stateRef = useRef(state);
  const mountedRef = useRef(true);
  const batchAbortRef = useRef(false);
  const lifecycleEventsRef = useRef<LifecycleEvidence[]>([]);
  const lifecycleSequenceRef = useRef(0);
  const memoryWarningCountRef = useRef(0);
  const runSequenceRef = useRef(0);

  const dispatch = useCallback((action: VisionCutoutPrototypeAction) => {
    stateRef.current = reduceVisionCutoutPrototype(stateRef.current, action);
    reactDispatch(action);
  }, []);

  const recordLifecycleEvent = useCallback(
    (kind: LifecycleEvidence['kind'], appState: AppStateStatus) => {
      lifecycleSequenceRef.current += 1;
      const event: LifecycleEvidence = {
        activeJobId: stateRef.current.activeJobId,
        appState,
        at: new Date().toISOString(),
        eventId: `lifecycle-${lifecycleSequenceRef.current}`,
        kind,
        memoryWarningCount: memoryWarningCountRef.current,
      };
      lifecycleEventsRef.current = [...lifecycleEventsRef.current, event].slice(-40);
      if (mountedRef.current) {
        setLifecycleEvents(lifecycleEventsRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    mountedRef.current = true;
    recordLifecycleEvent('app-state', AppState.currentState);
    const stateSubscription = AppState.addEventListener('change', (nextState) => {
      recordLifecycleEvent('app-state', nextState);
    });
    const memorySubscription = AppState.addEventListener('memoryWarning', () => {
      memoryWarningCountRef.current += 1;
      if (mountedRef.current) {
        setMemoryWarningCount(memoryWarningCountRef.current);
      }
      recordLifecycleEvent('memory-warning', AppState.currentState);
    });
    return () => {
      stateSubscription.remove();
      memorySubscription.remove();
      mountedRef.current = false;
      const plan = createVisionCutoutUnmountPlan(stateRef.current);
      if (plan.cancelJobId) {
        void visionCutoutClient.cancel(plan.cancelJobId);
      }
      if (plan.cleanupJobId) {
        void visionCutoutClient.cleanup(plan.cleanupJobId);
      }
    };
  }, [recordLifecycleEvent]);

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

  const bestEffortCleanup = useCallback(async (jobId: string) => {
    try {
      return await visionCutoutClient.cleanup(jobId);
    } catch {
      return undefined;
    }
  }, []);

  const appendRunEvidence = useCallback((evidence: RunEvidence) => {
    if (mountedRef.current) {
      setRunHistory((current) => [...current, evidence].slice(-50));
    }
  }, []);

  const executeRun = useCallback(async (
    fixtureId: VisionCutoutFixtureId,
    autoCleanup: boolean,
  ) => {
    if (!canStartVisionCutout(stateRef.current)) return false;
    prototypeJobSequence += 1;
    runSequenceRef.current += 1;
    const sequence = runSequenceRef.current;
    const jobId = `prototype-cutout-${Date.now().toString(36)}-${prototypeJobSequence.toString(36)}`;
    const jsStartedAt = new Date().toISOString();
    const memoryWarningCountBefore = memoryWarningCountRef.current;
    const coldWarmLabel: ColdWarmLabel = sequence === 1
      ? 'cold-first-run'
      : 'warm-subsequent';
    dispatch({ jobId, type: 'start' });

    let cleanupResult: VisionCutoutNativeResult | undefined;
    try {
      const result = await visionCutoutClient.startSyntheticCutout(fixtureId, jobId);
      const latest = stateRef.current;
      const acceptedSuccess = result.status === 'succeeded' &&
        validateVisionCutoutSucceededResult(result, jobId, fixtureId);
      const cleanupRequired = autoCleanup || !mountedRef.current ||
        latest.activeJobId !== jobId || latest.status === 'cancelling' || !acceptedSuccess;
      if (cleanupRequired) {
        cleanupResult = await bestEffortCleanup(jobId);
      }
      const jsFinishedAt = new Date().toISOString();
      appendRunEvidence({
        cleanupResult,
        coldWarmLabel,
        fixtureId,
        jobId,
        jsFinishedAt,
        jsStartedAt,
        lifecycleEventIds: lifecycleEventsRef.current
          .filter((event) => event.activeJobId === jobId)
          .map((event) => event.eventId),
        memoryWarningCountAfter: memoryWarningCountRef.current,
        memoryWarningCountBefore,
        promiseRejected: false,
        result,
        sequence,
      });
      if (mountedRef.current) {
        dispatch({ jobId, result, type: 'native-result' });
        if (
          autoCleanup && cleanupResult?.status === 'cleaned' &&
          cleanupResult.cleanupOutputAbsent === true
        ) {
          dispatch({ cleanupOutputAbsent: true, jobId, type: 'cleanup-completed' });
        }
      }
      return true;
    } catch {
      cleanupResult = await bestEffortCleanup(jobId);
      const jsFinishedAt = new Date().toISOString();
      appendRunEvidence({
        cleanupResult,
        coldWarmLabel,
        fixtureId,
        jobId,
        jsFinishedAt,
        jsStartedAt,
        lifecycleEventIds: lifecycleEventsRef.current
          .filter((event) => event.activeJobId === jobId)
          .map((event) => event.eventId),
        memoryWarningCountAfter: memoryWarningCountRef.current,
        memoryWarningCountBefore,
        promiseRejected: true,
        sequence,
      });
      if (mountedRef.current) {
        dispatch({
          cleanupOutputAbsent: cleanupResult?.cleanupOutputAbsent,
          errorCode: 'native-call-failed',
          jobId,
          type: 'operation-failed',
        });
      }
      return false;
    }
  }, [appendRunEvidence, bestEffortCleanup, dispatch]);

  const handleRun = useCallback(() => {
    if (batchRunning) return;
    void executeRun(stateRef.current.selectedFixtureId, false);
  }, [batchRunning, executeRun]);

  const handleRunTen = useCallback(async () => {
    if (batchRunning || !canStartVisionCutout(stateRef.current)) return;
    batchAbortRef.current = false;
    setBatchRunning(true);
    const fixtureId = stateRef.current.selectedFixtureId;
    for (let index = 0; index < 10; index += 1) {
      if (batchAbortRef.current || !mountedRef.current) break;
      const attempted = await executeRun(fixtureId, true);
      if (!attempted || !canStartVisionCutout(stateRef.current)) break;
    }
    if (mountedRef.current) {
      setBatchRunning(false);
    }
  }, [batchRunning, executeRun]);

  const handleCancel = useCallback(async () => {
    const jobId = stateRef.current.activeJobId;
    if (!jobId || stateRef.current.status !== 'processing') return;
    batchAbortRef.current = true;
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
        setRunHistory((current) => current.map((entry) =>
          entry.jobId === jobId ? { ...entry, cleanupResult: result } : entry));
        if (result.status === 'cleaned' && result.cleanupOutputAbsent === true) {
          dispatch({ cleanupOutputAbsent: true, jobId, type: 'cleanup-completed' });
        } else {
          dispatch({
            cleanupOutputAbsent: result.cleanupOutputAbsent,
            errorCode: 'cleanup-failed',
            jobId,
            type: 'operation-failed',
          });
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
  const runDisabled = batchRunning || !canStartVisionCutout(state);
  const cancelDisabled = state.status !== 'processing';
  const cleanupDisabled = !result?.outputLocalUri ||
    state.status === 'processing' || state.status === 'cancelling';
  const capabilityCheckDisabled = batchRunning || state.status === 'checking' ||
    state.status === 'processing' || state.status === 'cancelling' || state.status === 'succeeded';
  const fixtureSelectionDisabled = batchRunning || state.status === 'processing' ||
    state.status === 'cancelling';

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
            Real person, pet, and hair fixtures: not provided.
          </Text>
        </View>

        <View accessible accessibilityRole="summary" style={styles.panel}>
          <Text style={styles.sectionTitle}>Capability and device</Text>
          <Text style={styles.body}>Status: {state.status}</Text>
          <Text style={styles.body}>
            Native module: {state.capability?.nativeModuleAvailable ? 'available' : 'not confirmed'}
          </Text>
          <Text style={styles.body}>
            iOS 17 Vision: {state.capability?.supported ? 'supported' : 'not confirmed or unsupported'}
          </Text>
          <Text style={styles.body}>iOS: {state.capability?.iosSystemVersion ?? 'not measured'}</Text>
          <Text style={styles.body}>
            Device: {state.capability?.hardwareModelIdentifier ?? 'not measured'}
          </Text>
          <Text style={styles.body}>Thermal: {state.capability?.thermalState ?? 'not measured'}</Text>
          <Text style={styles.body}>
            Battery reference: {formatBattery(state.capability?.batteryLevelFraction, state.capability?.batteryState)}
          </Text>
          <Text style={styles.note}>Battery is reference metadata, not a strict energy measurement.</Text>
          <Text style={styles.body}>Memory warnings observed: {memoryWarningCount}</Text>
          <Text style={styles.body}>Real fixture: not provided</Text>
          {state.errorCode ? <Text style={styles.error}>Reason: {state.errorCode}</Text> : null}
        </View>

        <PrototypeButton
          accessibilityHint="Checks the optional local module, iOS 17 Vision API, and device metadata."
          accessibilityLabel="Check cutout prototype capability"
          disabled={capabilityCheckDisabled}
          label="Check capability"
          onPress={handleCheckCapability}
        />

        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Synthetic fixture</Text>
          {visionCutoutFixtureIds.map((fixtureId) => (
            <Pressable
              accessibilityHint={fixtureId === 'invalid-fixture'
                ? 'Runs the negative invalid fixture path.'
                : 'Selects a code-generated fixture without Photo Library access.'}
              accessibilityLabel={`Select synthetic fixture ${fixtureId}`}
              accessibilityRole="button"
              accessibilityState={{
                disabled: fixtureSelectionDisabled,
                selected: state.selectedFixtureId === fixtureId,
              }}
              disabled={fixtureSelectionDisabled}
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
            accessibilityHint={runDisabled ? 'Check capability first, clean up output, or wait for the active job.' : 'Runs one selected synthetic fixture.'}
            accessibilityLabel="Run synthetic cutout prototype once"
            disabled={runDisabled}
            label="Run once"
            onPress={handleRun}
          />
          <PrototypeButton
            accessibilityHint={runDisabled ? 'Check capability first, clean up output, or wait for the active job.' : 'Runs the selected fixture ten times serially and cleans each output.'}
            accessibilityLabel="Run selected synthetic fixture ten times serially"
            disabled={runDisabled}
            label={batchRunning ? '10-run sequence active' : 'Run 10 serial'}
            onPress={() => { void handleRunTen(); }}
          />
          <PrototypeButton
            accessibilityHint={cancelDisabled ? 'There is no running job to cancel.' : 'Requests cancellation; use high-workload for a reproducible window.'}
            accessibilityLabel="Cancel synthetic cutout job"
            disabled={cancelDisabled}
            label="Cancel"
            onPress={handleCancel}
          />
          <PrototypeButton
            accessibilityHint={cleanupDisabled ? 'There is no successful output to remove.' : 'Deletes the private temporary PNG and verifies target absence.'}
            accessibilityLabel="Clean up temporary cutout output"
            disabled={cleanupDisabled}
            label="Cleanup"
            onPress={handleCleanup}
          />
        </View>

        {result ? <ResultSummary result={result} /> : null}
        {result?.outputLocalUri ? (
          <CheckerboardPreview outputLocalUri={result.outputLocalUri} />
        ) : null}

        <RunHistory entries={runHistory} />
        <LifecycleHistory entries={lifecycleEvents} />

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
      <Text style={styles.sectionTitle}>Latest native result</Text>
      <Text style={styles.body}>Job: {result.jobId}</Text>
      <Text style={styles.body}>Fixture: {result.fixtureId ?? 'none'}</Text>
      <Text style={styles.body}>Status: {result.status}</Text>
      <Text style={styles.body}>Duration: {formatNumber(result.durationMs)} ms</Text>
      <Text style={styles.body}>Input: {formatDimensions(result.inputWidth, result.inputHeight)}</Text>
      <Text style={styles.body}>Output: {formatDimensions(result.outputWidth, result.outputHeight)}</Text>
      <Text style={styles.body}>Output bytes: {result.outputBytes ?? 'none'}</Text>
      <Text style={styles.body}>MIME: {result.mime ?? 'none'}</Text>
      <Text style={styles.body}>
        True alpha: {result.alpha === true ? 'verified from pixels' : 'not verified'};
        transparent pixels {result.transparentPixelCount ?? 'none'};
        min/max {result.alphaMin ?? 'none'}/{result.alphaMax ?? 'none'}
      </Text>
      <Text style={styles.body}>
        Footprint before/after/max-sampled: {formatBytes(result.processFootprintBeforeBytes)} /{' '}
        {formatBytes(result.processFootprintAfterBytes)} / {formatBytes(result.processFootprintMaxSampledBytes)}
      </Text>
      <Text style={styles.body}>
        Memory samples: {result.memorySampleCount ?? 'none'} at {result.memorySamplingIntervalMs ?? 'none'} ms
      </Text>
      <Text style={styles.body}>
        Fixture metadata: {result.fixtureOrientation ?? 'none'}, {result.fixtureColorSpace ?? 'none'}, {result.fixtureDynamicRange ?? 'none'}
      </Text>
      <Text style={styles.body}>
        Cancel latency: {result.cancellationLatencyMs === undefined ? 'none' : `${formatNumber(result.cancellationLatencyMs)} ms`}
      </Text>
      <Text style={styles.body}>
        Temp entries/bytes/residue: {result.prototypeTempEntryCount ?? 'none'} / {result.prototypeTempBytes ?? 'none'} / {result.prototypeTempResidueCount ?? 'none'}
      </Text>
      <Text style={styles.body}>
        Target output exists: {formatBoolean(result.jobOutputExists)}; cleanup absent: {formatBoolean(result.cleanupOutputAbsent)}
      </Text>
      <Text style={styles.body}>
        Vision NSError: {result.visionErrorDomain ?? 'none'} / {result.visionErrorCode ?? 'none'}
      </Text>
      <Text style={styles.body}>
        Device/iOS/thermal: {result.hardwareModelIdentifier ?? 'none'} / {result.iosSystemVersion ?? 'none'} / {result.thermalState ?? 'none'}
      </Text>
      <Text style={styles.body}>
        Battery reference: {formatBattery(result.batteryLevelFraction, result.batteryState)}
      </Text>
      <PhaseDurations result={result} />
    </View>
  );
}

function RunHistory({ entries }: { entries: RunEvidence[] }) {
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Run history table ({entries.length})</Text>
      <Text style={styles.note}>
        History remains on this screen; 10-run is serial and auto-cleans every output.
        Cold means the first attempt in this screen session; warm means each subsequent attempt.
      </Text>
      {entries.length === 0 ? <Text style={styles.body}>No runs recorded.</Text> : entries.map((entry) => {
        const result = entry.result;
        const cleanup = entry.cleanupResult;
        return (
          <View accessible accessibilityRole="summary" key={`${entry.sequence}-${entry.jobId}`} style={styles.historyRow}>
            <Text style={styles.historyTitle}>#{entry.sequence} {entry.coldWarmLabel} · {entry.fixtureId}</Text>
            <Text style={styles.body}>Job: {entry.jobId}</Text>
            <Text style={styles.body}>JS window: {entry.jsStartedAt} to {entry.jsFinishedAt}</Text>
            <Text style={styles.body}>Result: {entry.promiseRejected ? 'start-promise-rejected' : result?.status ?? 'missing'}</Text>
            <Text style={styles.body}>Duration: {result ? `${formatNumber(result.durationMs)} ms` : 'not measured'}</Text>
            <Text style={styles.body}>
              Memory B/A/max: {formatBytes(result?.processFootprintBeforeBytes)} / {formatBytes(result?.processFootprintAfterBytes)} / {formatBytes(result?.processFootprintMaxSampledBytes)}
            </Text>
            <Text style={styles.body}>
              Samples: {result?.memorySampleCount ?? 'none'} @ {result?.memorySamplingIntervalMs ?? 'none'} ms
            </Text>
            <Text style={styles.body}>
              Output: {formatDimensions(result?.outputWidth, result?.outputHeight)}, {result?.outputBytes ?? 'none'} bytes
            </Text>
            <Text style={styles.body}>
              Alpha transparent/min/max: {result?.transparentPixelCount ?? 'none'} / {result?.alphaMin ?? 'none'} / {result?.alphaMax ?? 'none'}
            </Text>
            <Text style={styles.body}>
              Cancel latency: {result?.cancellationLatencyMs === undefined ? 'none' : `${formatNumber(result.cancellationLatencyMs)} ms`}
            </Text>
            <Text style={styles.body}>
              Cleanup absent/temp residue: {formatBoolean(cleanup?.cleanupOutputAbsent)} / {cleanup?.prototypeTempResidueCount ?? 'none'}
            </Text>
            <Text style={styles.body}>
              Error/domain/code: {result?.errorCode ?? (entry.promiseRejected ? 'native-call-failed' : 'none')} / {result?.visionErrorDomain ?? 'none'} / {result?.visionErrorCode ?? 'none'}
            </Text>
            <Text style={styles.body}>
              Device/iOS/thermal: {result?.hardwareModelIdentifier ?? 'none'} / {result?.iosSystemVersion ?? 'none'} / {result?.thermalState ?? 'none'}
            </Text>
            <Text style={styles.body}>
              Battery reference: {formatBattery(result?.batteryLevelFraction, result?.batteryState)}
            </Text>
            <Text style={styles.body}>
              Lifecycle IDs: {entry.lifecycleEventIds.length > 0 ? entry.lifecycleEventIds.join(', ') : 'none during run'}
            </Text>
            <Text style={styles.body}>
              Memory warnings before/after: {entry.memoryWarningCountBefore}/{entry.memoryWarningCountAfter}
            </Text>
            {result ? <PhaseDurations result={result} /> : null}
          </View>
        );
      })}
    </View>
  );
}

function LifecycleHistory({ entries }: { entries: LifecycleEvidence[] }) {
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Lifecycle and memory-warning history</Text>
      {entries.length === 0 ? <Text style={styles.body}>No lifecycle events recorded.</Text> : entries.map((entry) => (
        <Text key={entry.eventId} style={styles.body}>
          {entry.eventId}: {entry.kind}, {entry.appState}, job {entry.activeJobId ?? 'none'}, warnings {entry.memoryWarningCount}, {entry.at}
        </Text>
      ))}
    </View>
  );
}

function PhaseDurations({ result }: { result: VisionCutoutNativeResult }) {
  const phases = result.phaseDurations;
  return (
    <Text style={styles.body}>
      Phases ms: fixture {formatNumber(phases?.fixtureRenderMs)}; Vision {formatNumber(phases?.visionRequestMs)};
      mask {formatNumber(phases?.maskedImageGenerationMs)}; render {formatNumber(phases?.outputRenderMs)};
      alpha {formatNumber(phases?.alphaInspectionMs)}; PNG {formatNumber(phases?.pngEncodingMs)};
      write {formatNumber(phases?.tempFileWriteMs)}
    </Text>
  );
}

function CheckerboardPreview({ outputLocalUri }: { outputLocalUri: string }) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Alpha checkerboard preview</Text>
      <View style={styles.checkerboard}>
        {checkerboardCells.map((row) => (
          <View key={`row-${row}`} style={styles.checkerRow}>
            {checkerboardCells.map((column) => (
              <View
                key={`cell-${row}-${column}`}
                style={(row + column) % 2 === 0 ? styles.checkerLight : styles.checkerDark}
              />
            ))}
          </View>
        ))}
        <Image
          accessible={false}
          resizeMode="contain"
          source={{ uri: outputLocalUri }}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </View>
  );
}

function formatDimensions(width?: number, height?: number) {
  return width && height ? `${width} x ${height}` : 'none';
}

function formatNumber(value?: number) {
  return value === undefined ? 'none' : value.toFixed(2);
}

function formatBytes(value?: number) {
  return value === undefined ? 'none' : `${value} B`;
}

function formatBoolean(value?: boolean) {
  return value === undefined ? 'not measured' : value ? 'yes' : 'no';
}

function formatBattery(
  level?: number,
  state?: 'unknown' | 'unplugged' | 'charging' | 'full',
) {
  const levelText = level === undefined ? 'level unavailable' : `${Math.round(level * 100)}%`;
  return `${levelText}, ${state ?? 'state unavailable'}`;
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
  note: {
    ...prototypeTokens.type.body,
    color: prototypeTokens.color.textSecondary,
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
  checkerboard: {
    borderColor: prototypeTokens.color.textSecondary,
    borderWidth: 1,
    height: 280,
    overflow: 'hidden',
    width: '100%',
  },
  checkerRow: {
    flex: 1,
    flexDirection: 'row',
  },
  checkerLight: {
    backgroundColor: '#f3f0e8',
    flex: 1,
  },
  checkerDark: {
    backgroundColor: '#8d8d8d',
    flex: 1,
  },
  historyRow: {
    borderColor: prototypeTokens.color.textSecondary,
    borderTopWidth: 1,
    gap: prototypeTokens.space.xs,
    paddingTop: prototypeTokens.space.sm,
  },
  historyTitle: {
    ...prototypeTokens.type.action,
    color: prototypeTokens.color.textPrimary,
  },
});
