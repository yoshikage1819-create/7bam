import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { DemoButton, DemoIconButton, DemoNotice } from '../demo/demoUi';
import { createSamplePhoto, isPhotoSourceAvailable, pickPhoto } from '../demo/photoSource';
import { prototypeTokens } from '../theme/tokens';
import { Icon } from '../ui/icons';
import { FadeImage, FadeInView, PressableScale, ui } from '../ui/kit';
import {
  cameraStartTimeoutMs,
  cameraUnavailableLines,
  classifyCameraError,
  coverCropRect,
  fitFrameWidth,
  otherFacing,
  outputSize,
  photoJpegQuality,
  planZoom,
  zoomCropRect,
  zoomLevels,
  type CameraErrorKind,
  type CameraFacing,
  type ZoomLevel,
  type ZoomRange,
} from './cameraLogic';
import type { GroupClock, GroupPost, GroupSummary } from './groupApiMapping';
import { errorMessage } from './groupLogic';
import type { GroupScreenContext } from './GroupScreens';
import {
  captionForUpload,
  captionMaxLength,
  describeNextPost,
  hasAnsweredSlot,
} from './groupTodayLogic';
import { themeForSlot } from './groupThemes';
import { createUuid, errorCodeOf } from './groupUi';
import { encodeLoopGif, loopGifSettings, type GifFrame } from './loopGif';
import { orderPostTargets, pendingTargets, toggleTarget } from './postTargets';

const { space } = prototypeTokens;

// Room the page keeps for everything that is not the 3:4 frame.
const reservedWithViewfinder = 156;
const reservedWithComposing = 180;
const shutterSize = 72;

type Captured = { postId: string; uri: string };
type Status = 'idle' | 'preparing' | 'uploading';
type Facts = { clock: GroupClock; posts: GroupPost[] };

function useDocumentVisible() {
  const [visible, setVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  );
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handle = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', handle);
    return () => document.removeEventListener('visibilitychange', handle);
  }, []);
  return visible;
}

function readMediaDevices(): MediaDevices | undefined {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return undefined;
  const devices = navigator.mediaDevices;
  return devices && typeof devices.getUserMedia === 'function' ? devices : undefined;
}

// The camera's own zoom range, where the browser reports one.
function readZoomRange(track: MediaStreamTrack | undefined): ZoomRange | undefined {
  if (!track || typeof track.getCapabilities !== 'function') return undefined;
  try {
    const zoom = (track.getCapabilities() as { zoom?: { max?: unknown; min?: unknown } }).zoom;
    return zoom && typeof zoom.min === 'number' && typeof zoom.max === 'number'
      ? { max: zoom.max, min: zoom.min }
      : undefined;
  } catch {
    return undefined;
  }
}

function stopStream(stream: MediaStream | undefined) {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}

// The part of the video the person saw in the 3:4 frame, as a JPEG data URI.
// The front camera is mirrored on screen only; the photo is not mirrored. A
// digital magnification saves the same middle part that was on screen.
function captureFrame(video: HTMLVideoElement, digitalZoom: number): string | undefined {
  const cover = coverCropRect(video.videoWidth, video.videoHeight);
  if (!cover) return undefined;
  const rect = zoomCropRect(cover, digitalZoom);
  const size = outputSize(rect.width, rect.height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  context.drawImage(video, rect.x, rect.y, rect.width, rect.height, 0, 0, size.width, size.height);
  const uri = canvas.toDataURL('image/jpeg', photoJpegQuality);
  return uri.startsWith('data:image/jpeg') ? uri : undefined;
}

// One frame of a loop GIF: the same part of the video as a photo, smaller.
function captureGifFrame(video: HTMLVideoElement, digitalZoom: number): GifFrame | undefined {
  const cover = coverCropRect(video.videoWidth, video.videoHeight);
  if (!cover) return undefined;
  const rect = zoomCropRect(cover, digitalZoom);
  const { height, width } = loopGifSettings;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  context.drawImage(video, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);
  return { data: context.getImageData(0, 0, width, height).data, height, width };
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type CaptureMode = 'photo' | 'gif';

// ---------------------------------------------------------------------------
// Viewfinder: mounted only while the Camera page is the current page, so
// leaving the page (or the app) unmounts it and the camera is switched off.
// ---------------------------------------------------------------------------

type ViewfinderState =
  | { phase: 'starting' }
  | { phase: 'live' }
  | { phase: 'unavailable'; reason: CameraErrorKind };

function Viewfinder({
  busy,
  canPick,
  canSample,
  facing,
  frameWidth,
  fullBleed,
  multiple,
  onCaptured,
  onDeviceCount,
  onFlip,
  onLibrary,
  onSample,
  pageWidth,
}: {
  busy: boolean;
  canPick: boolean;
  canSample: boolean;
  facing: CameraFacing;
  frameWidth: number;
  // The frame reaches both edges of the page, so its corners are square.
  fullBleed: boolean;
  multiple: boolean;
  onCaptured: (uri: string) => void;
  onDeviceCount: (count: number) => void;
  onFlip: () => void;
  onLibrary: () => void;
  onSample: () => void;
  pageWidth: number;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const liveRef = useRef(false);
  const [state, setState] = useState<ViewfinderState>(() =>
    readMediaDevices()
      ? { phase: 'starting' }
      : { phase: 'unavailable', reason: 'failed' },
  );
  const [captureFailed, setCaptureFailed] = useState(false);
  // 7bam is for loop GIFs: the camera opens ready to record one.
  const [mode, setMode] = useState<CaptureMode>('gif');
  // Frames taken so far while a loop GIF is being recorded.
  const [recorded, setRecorded] = useState<number | undefined>();
  const trackRef = useRef<MediaStreamTrack | undefined>(undefined);
  const [zoom, setZoom] = useState<ZoomLevel>(1);
  // The part of the magnification the picture itself makes up (see planZoom).
  const [digitalZoom, setDigitalZoom] = useState(1);

  const changeZoom = (level: ZoomLevel) => {
    setZoom(level);
    const track = trackRef.current;
    const plan = planZoom(level, readZoomRange(track));
    if (!track || plan.hardware === undefined) {
      setDigitalZoom(planZoom(level).digital);
      return;
    }
    track
      .applyConstraints({ advanced: [{ zoom: plan.hardware } as MediaTrackConstraintSet] })
      .then(
        () => {
          if (trackRef.current === track) setDigitalZoom(plan.digital);
        },
        () => {
          // The camera refused: the picture makes up all of it.
          if (trackRef.current === track) setDigitalZoom(planZoom(level).digital);
        },
      );
  };

  useEffect(() => {
    const mediaDevices = readMediaDevices();
    if (!mediaDevices) return undefined;
    const video = videoRef.current;
    let cancelled = false;
    let stream: MediaStream | undefined;
    // A camera that has not started in time becomes the quiet fallback, never
    // an endless wait. If it does start later, it is used after all.
    const timer = setTimeout(() => {
      if (!cancelled && !liveRef.current) setState({ phase: 'unavailable', reason: 'failed' });
    }, cameraStartTimeoutMs);

    mediaDevices
      .getUserMedia({
        audio: false,
        // Ideals only (never a failure): a phone otherwise tends to hand out
        // a 640x480 stream, which is small for a photo.
        video: { facingMode: { ideal: facing }, height: { ideal: 1440 }, width: { ideal: 1920 } },
      })
      .then(
        (opened) => {
          if (cancelled) {
            stopStream(opened);
            return;
          }
          stream = opened;
          trackRef.current = opened.getVideoTracks()[0];
          for (const track of opened.getVideoTracks()) {
            track.addEventListener('ended', () => {
              if (!cancelled) setState({ phase: 'unavailable', reason: 'failed' });
            });
          }
          if (video) {
            video.srcObject = opened;
            video.play().catch(() => {
              // Autoplay refused: the start timeout shows the fallback.
            });
          }
          if (typeof mediaDevices.enumerateDevices === 'function') {
            mediaDevices.enumerateDevices().then(
              (devices) => {
                if (!cancelled) {
                  onDeviceCount(devices.filter((device) => device.kind === 'videoinput').length);
                }
              },
              () => {
                // Without the list the flip button simply stays hidden.
              },
            );
          }
        },
        (error: unknown) => {
          if (cancelled) return;
          clearTimeout(timer);
          setState({ phase: 'unavailable', reason: classifyCameraError(error) });
        },
      );

    return () => {
      cancelled = true;
      clearTimeout(timer);
      trackRef.current = undefined;
      stopStream(stream);
      if (video) video.srcObject = null;
    };
  }, [facing, onDeviceCount]);

  // A short burst of frames that becomes a loop GIF.
  const captureGif = async () => {
    const video = videoRef.current;
    if (!video || state.phase !== 'live' || recorded !== undefined) return;
    const frames: GifFrame[] = [];
    let uri: string | undefined;
    try {
      for (let index = 0; index < loopGifSettings.frameCount; index += 1) {
        setRecorded(index + 1);
        const frame = captureGifFrame(video, digitalZoom);
        if (!frame) throw new Error('frame');
        frames.push(frame);
        if (index < loopGifSettings.frameCount - 1) await wait(loopGifSettings.frameIntervalMs);
      }
      uri = encodeLoopGif(frames);
    } catch {
      uri = undefined;
    }
    setRecorded(undefined);
    if (uri) {
      setCaptureFailed(false);
      onCaptured(uri);
    } else {
      setCaptureFailed(true);
    }
  };

  const capture = () => {
    if (mode === 'gif') {
      void captureGif();
      return;
    }
    const video = videoRef.current;
    if (!video || state.phase !== 'live') return;
    let uri: string | undefined;
    try {
      uri = captureFrame(video, digitalZoom);
    } catch {
      uri = undefined;
    }
    if (uri) {
      setCaptureFailed(false);
      onCaptured(uri);
    } else {
      setCaptureFailed(true);
    }
  };

  const frameStyle = { height: Math.round((frameWidth * 4) / 3), width: frameWidth };
  const live = state.phase === 'live';
  const unavailable = state.phase === 'unavailable';

  return (
    <View style={styles.center}>
      <View
        style={[styles.frame, fullBleed ? styles.frameFullBleed : null, frameStyle]}
        testID="group-camera-frame"
      >
        {Platform.OS === 'web' ? (
          <video
            aria-label="カメラのプレビュー"
            autoPlay
            data-testid="group-camera-video"
            muted
            onPlaying={() => {
              liveRef.current = true;
              setState({ phase: 'live' });
            }}
            playsInline
            ref={(node) => {
              videoRef.current = node;
            }}
            style={{
              height: '100%',
              left: 0,
              objectFit: 'cover',
              position: 'absolute',
              top: 0,
              transform: `${facing === 'user' ? 'scaleX(-1) ' : ''}scale(${digitalZoom})`,
              visibility: live ? 'visible' : 'hidden',
              width: '100%',
            }}
          />
        ) : null}
        {state.phase === 'starting' ? (
          <View
            accessibilityLabel="カメラを準備しています"
            accessibilityRole="progressbar"
            accessible
            style={styles.frameOverlay}
            testID="group-camera-starting"
          >
            <Text style={styles.frameText}>カメラを準備しています</Text>
          </View>
        ) : null}
        {state.phase === 'unavailable' ? (
          <View style={styles.frameOverlay} testID="group-camera-unavailable">
            <Icon color={ui.color.inkSoft} name="camera" size={28} />
            <View style={styles.fallbackText}>
              {cameraUnavailableLines(state.reason).map((line) => (
                <Text key={line} style={styles.frameText}>
                  {line}
                </Text>
              ))}
            </View>
            <View style={styles.fallbackActions}>
              {canPick ? (
                <DemoButton
                  accessibilityHint="この端末の写真をえらぶか、カメラで撮ります。"
                  disabled={busy}
                  icon="camera"
                  label={busy ? '写真を準備しています' : '写真をえらぶ・撮る'}
                  onPress={onLibrary}
                  testID="group-camera-pick"
                  variant="primary"
                />
              ) : null}
              {canSample ? (
                <DemoButton
                  disabled={busy}
                  icon="sparkle"
                  label="サンプル写真でためす"
                  onPress={onSample}
                  testID="group-camera-sample"
                  variant="quiet"
                />
              ) : null}
            </View>
          </View>
        ) : null}
        {live ? (
          <View accessibilityLabel="倍率" accessibilityRole="radiogroup" style={styles.zoomRow}>
            {zoomLevels.map((level) => {
              const selected = level === zoom;
              return (
                <PressableScale
                  accessibilityLabel={`${level}倍`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  aria-checked={selected}
                  key={level}
                  onPress={() => changeZoom(level)}
                  pressedScale={0.92}
                  style={[styles.zoomChip, selected ? styles.zoomChipSelected : null]}
                  testID={`group-camera-zoom-${level}`}
                >
                  <Text style={[styles.zoomText, selected ? styles.zoomTextSelected : null]}>
                    {level}×
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        ) : null}
      </View>

      {unavailable ? null : (
        <>
          <View accessibilityRole="radiogroup" style={styles.modeRow}>
            {(
              [
                ['photo', '写真'],
                ['gif', 'GIF'],
              ] as const
            ).map(([value, label]) => {
              const selected = mode === value;
              return (
                <PressableScale
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  aria-checked={selected}
                  disabled={recorded !== undefined}
                  key={value}
                  onPress={() => setMode(value)}
                  pressedScale={0.94}
                  style={[styles.modeChip, selected ? styles.modeChipSelected : null]}
                  testID={`group-camera-mode-${value}`}
                >
                  <Text style={[styles.modeText, selected ? styles.modeTextSelected : null]}>{label}</Text>
                </PressableScale>
              );
            })}
          </View>
          <View style={[styles.shutterRow, { width: Math.min(frameWidth, pageWidth - 40) }]}>
            <View style={styles.shutterSide}>
              {canPick ? (
                <DemoIconButton
                  disabled={busy}
                  icon="grid"
                  label="ライブラリからえらぶ"
                  onPress={onLibrary}
                  testID="group-camera-library"
                />
              ) : null}
            </View>
            <PressableScale
              accessibilityLabel={mode === 'gif' ? 'ループGIFを撮る' : '撮る'}
              accessibilityRole="button"
              accessibilityState={{ busy: recorded !== undefined, disabled: !live }}
              disabled={!live || recorded !== undefined}
              onPress={capture}
              pressedScale={0.92}
              style={[styles.shutter, live ? null : styles.shutterDisabled]}
              testID="group-camera-shutter"
            >
              <View style={[styles.shutterDisc, mode === 'gif' ? styles.shutterDiscGif : null]}>
                {mode === 'gif' ? (
                  <Text style={styles.shutterGifText}>
                    {recorded === undefined ? 'GIF' : `${recorded}/${loopGifSettings.frameCount}`}
                  </Text>
                ) : null}
              </View>
            </PressableScale>
            <View style={[styles.shutterSide, styles.shutterSideEnd]}>
              {multiple ? (
                <DemoIconButton
                  disabled={!live}
                  icon="refresh"
                  label="カメラを切りかえる"
                  onPress={onFlip}
                  testID="group-camera-flip"
                />
              ) : null}
            </View>
          </View>
        </>
      )}
      {captureFailed ? (
        <View style={styles.notice}>
          <DemoNotice role="alert" testID="group-camera-capture-failed">
            撮影できませんでした。もう一度ためしてください。
          </DemoNotice>
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export function CameraPage({
  active,
  context,
  groups,
  onPosted,
}: {
  // True only while this page is the current page of the pager.
  active: boolean;
  context: GroupScreenContext;
  // Every Group the person is in: the photo can go to several at once.
  groups: readonly GroupSummary[];
  // Called after every chosen Group took the photo: the shell goes to Today.
  onPosted: (groupIds: readonly string[]) => void;
  // The Group's fixed timezone (the slot comes from the Group clock).
  timezone: string;
}) {
  const { api, groupId, memberId } = context;
  const visible = useDocumentVisible();
  const screen = useWindowDimensions();
  const [container, setContainer] = useState<{ height: number; width: number } | undefined>();
  const [facing, setFacing] = useState<CameraFacing>('environment');
  const [deviceCount, setDeviceCount] = useState(0);
  const [captured, setCaptured] = useState<Captured | undefined>();
  const [caption, setCaption] = useState('');
  // The Groups this photo goes to, and those that already took it.
  const [targets, setTargets] = useState<string[]>([groupId]);
  const [postedTo, setPostedTo] = useState<string[]>([]);
  // One post id per Group, kept for retries so none is posted twice.
  const postIdsRef = useRef<Record<string, string>>({});
  const [captionFocused, setCaptionFocused] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | undefined>();
  const [pickFailed, setPickFailed] = useState(false);
  const [facts, setFacts] = useState<Facts | undefined>();
  const [factsTick, setFactsTick] = useState(0);
  const mountedRef = useRef(true);
  const sampleCountRef = useRef(0);
  const canPick = isPhotoSourceAvailable();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // What the next post will be: read when the page becomes the current one,
  // and again after posting.
  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    Promise.all([api.getClock(groupId), api.listPosts(groupId)]).then(
      ([clock, posts]) => {
        if (!cancelled) setFacts({ clock, posts });
      },
      () => {
        // The line saying what it will be is left out; posting still works.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [active, api, groupId, factsTick]);

  const width = container?.width ?? screen.width;
  const height = container?.height ?? Math.max(0, screen.height - 64);
  const composing = captured !== undefined;
  // The viewfinder takes the whole width of the page; the photo being
  // posted keeps the page's side margins.
  const frameWidth = composing
    ? fitFrameWidth(width, height, reservedWithComposing)
    : fitFrameWidth(width, height, reservedWithViewfinder, { maxWidth: 520, sideMargin: 0 });
  const busy = status !== 'idle';

  const onLayout = (event: LayoutChangeEvent) => {
    const { height: nextHeight, width: nextWidth } = event.nativeEvent.layout;
    if (nextWidth <= 0 || nextHeight <= 0) return;
    setContainer((previous) =>
      previous && previous.width === nextWidth && previous.height === nextHeight
        ? previous
        : { height: nextHeight, width: nextWidth },
    );
  };

  const accept = (uri: string) => {
    const postId = createUuid();
    postIdsRef.current = { [groupId]: postId };
    setCaptured({ postId, uri });
    setTargets([groupId]);
    setPostedTo([]);
    setCaption('');
    setMessage(undefined);
    setPickFailed(false);
  };

  const choose = () => {
    if (status !== 'idle') return;
    setStatus('preparing');
    setPickFailed(false);
    pickPhoto().then(
      (uri) => {
        if (!mountedRef.current) return;
        setStatus('idle');
        if (uri) accept(uri);
      },
      () => {
        if (!mountedRef.current) return;
        setStatus('idle');
        setPickFailed(true);
      },
    );
  };

  const trySample = () => {
    setPickFailed(false);
    sampleCountRef.current += 1;
    const uri = createSamplePhoto(sampleCountRef.current + (facts?.posts.length ?? 0));
    if (uri) accept(uri);
    else setPickFailed(true);
  };

  const retake = () => {
    if (busy) return;
    setCaptured(undefined);
    setCaption('');
    setMessage(undefined);
  };

  const postIdFor = (targetId: string) => {
    const known = postIdsRef.current[targetId];
    if (known) return known;
    const created = createUuid();
    postIdsRef.current = { ...postIdsRef.current, [targetId]: created };
    return created;
  };

  // One Group after another. The same post id is sent again on retry, so a
  // retry never makes a second post, and Groups that took it are skipped.
  const post = async () => {
    if (!captured || busy) return;
    const pending = pendingTargets(targets, postedTo);
    if (pending.length === 0) return;
    setStatus('uploading');
    setMessage(undefined);
    const done = [...postedTo];
    for (const targetId of pending) {
      try {
        await api.uploadPost(targetId, captured.uri, postIdFor(targetId), captionForUpload(caption));
        done.push(targetId);
      } catch (error) {
        if (!mountedRef.current) return;
        setStatus('idle');
        setPostedTo(done);
        const failedName = groups.find((group) => group.id === targetId)?.name;
        setMessage(
          done.length > 0 && failedName
            ? `「${failedName}」には投稿できませんでした。もう一度押すと、残りのグループにだけ投稿します。`
            : errorMessage(errorCodeOf(error), 'post'),
        );
        return;
      }
    }
    if (!mountedRef.current) return;
    setStatus('idle');
    setCaptured(undefined);
    setCaption('');
    setPostedTo([]);
    setFactsTick((value) => value + 1);
    onPosted(done);
  };

  const choices = orderPostTargets(groups, groupId);
  const toggle = (targetId: string) => {
    if (busy) return;
    setTargets((previous) => toggleTarget(previous, targetId, postedTo));
  };

  // What the photo will be is known for the Group on screen only.
  const onlyHere = targets.length === 1 && targets[0] === groupId;
  const nextPostLine = facts && onlyHere
    ? describeNextPost(
        facts.clock.slot,
        themeForSlot(facts.clock.today, facts.clock.slot).title,
        hasAnsweredSlot(facts.posts, facts.clock.today, memberId, facts.clock.slot),
      )
    : undefined;

  let body;
  if (captured) {
    body = (
      <FadeInView style={styles.center} testID="group-camera-composing">
        <FadeImage
          accessibilityLabel="撮った写真のプレビュー"
          style={[styles.preview, { height: Math.round((frameWidth * 4) / 3), width: frameWidth }]}
          uri={captured.uri}
        />
        <TextInput
          accessibilityLabel="写真にそえるひとこと"
          editable={!busy}
          maxLength={captionMaxLength}
          onBlur={() => setCaptionFocused(false)}
          onChangeText={setCaption}
          onFocus={() => setCaptionFocused(true)}
          onSubmitEditing={() => void post()}
          placeholder="ひとこと（なくても大丈夫）"
          placeholderTextColor={ui.color.inkSoft}
          returnKeyType="done"
          style={[
            styles.captionInput,
            { width: frameWidth },
            captionFocused ? styles.captionInputFocused : null,
          ]}
          testID="group-camera-caption"
          value={caption}
        />
        {choices.length > 1 ? (
          <View style={[styles.targets, { width: frameWidth }]} testID="group-camera-targets">
            <Text style={styles.targetsLabel}>投稿するグループ</Text>
            <View style={styles.targetRow}>
              {choices.map((choice) => {
                const posted = postedTo.includes(choice.id);
                const selected = posted || targets.includes(choice.id);
                return (
                  <PressableScale
                    accessibilityLabel={posted ? `${choice.name}（投稿ずみ）` : choice.name}
                    accessibilityRole="checkbox"
                    aria-checked={selected}
                    aria-disabled={busy || posted}
                    disabled={busy || posted}
                    key={choice.id}
                    onPress={() => toggle(choice.id)}
                    pressedScale={0.94}
                    style={[styles.targetChip, selected ? styles.targetChipSelected : null]}
                    testID={`group-camera-target-${choice.id}`}
                  >
                    {selected ? (
                      <Icon color={ui.color.surface} name="check" size={16} />
                    ) : null}
                    <Text
                      numberOfLines={1}
                      style={[styles.targetText, selected ? styles.targetTextSelected : null]}
                    >
                      {choice.name}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        ) : null}
        {nextPostLine ? (
          <Text style={[styles.nextKind, { width: frameWidth }]} testID="group-camera-next-kind">
            {nextPostLine}
          </Text>
        ) : null}
        {message ? (
          <DemoNotice role="alert" testID="group-camera-failed">
            {message}
          </DemoNotice>
        ) : null}
        <View style={[styles.actions, { width: frameWidth }]}>
          <View style={styles.action}>
            <DemoButton
              disabled={busy}
              icon="check"
              label={
                busy
                  ? '投稿しています'
                  : message
                    ? 'もう一度投稿する'
                    : targets.length > 1
                      ? `${targets.length}つに投稿する`
                      : '投稿する'
              }
              onPress={() => void post()}
              testID="group-camera-post"
              variant="primary"
            />
          </View>
          <View style={styles.action}>
            <DemoButton
              disabled={busy}
              label="とりなおす"
              onPress={retake}
              testID="group-camera-retake"
            />
          </View>
        </View>
      </FadeInView>
    );
  } else if (active && visible) {
    body = (
      <Viewfinder
        busy={busy}
        canPick={canPick}
        canSample={isPhotoSourceAvailable()}
        facing={facing}
        frameWidth={frameWidth}
        fullBleed={frameWidth >= width}
        key={facing}
        multiple={deviceCount > 1}
        onCaptured={accept}
        onDeviceCount={setDeviceCount}
        onFlip={() => setFacing(otherFacing)}
        onLibrary={choose}
        onSample={trySample}
        pageWidth={width}
      />
    );
  } else {
    // Not the current page (or the app is in the background): the camera is
    // off and nothing has been asked of the browser.
    body = (
      <View style={styles.center}>
        <View
          style={[
            styles.frame,
            { height: Math.round((frameWidth * 4) / 3), width: frameWidth },
          ]}
        >
          <View style={styles.frameOverlay}>
            <Text style={styles.frameText}>カメラを準備しています</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View onLayout={onLayout} style={styles.root} testID="group-camera">
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {body}
        {pickFailed ? (
          <View style={styles.notice}>
            <DemoNotice role="alert" testID="group-camera-pick-failed">
              写真を読みこめませんでした。写真は保存されていません。もう一度おためしください。
            </DemoNotice>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { alignSelf: 'center', flexDirection: 'row', gap: space.sm, marginTop: space.sm + 2 },
  captionInput: {
    backgroundColor: ui.color.surface,
    borderColor: ui.color.hairline,
    borderRadius: 12,
    borderWidth: 1,
    color: ui.color.ink,
    fontSize: 16, // 16px minimum: iOS Safari zooms the page into smaller inputs.
    lineHeight: 22,
    marginTop: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  captionInputFocused: { borderColor: ui.color.ink },
  center: { alignItems: 'center', alignSelf: 'stretch' },
  fallbackActions: { alignSelf: 'stretch', gap: space.xs, marginTop: space.md },
  fallbackText: { alignSelf: 'stretch', gap: space.xs, marginTop: space.sm },
  frame: {
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: ui.radius.photo,
    overflow: 'hidden',
  },
  frameFullBleed: { borderRadius: 0 },
  frameOverlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: space.md,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  frameText: { ...ui.type.body, color: ui.color.inkMuted, textAlign: 'center' },
  notice: { alignSelf: 'stretch', paddingHorizontal: space.lg },
  nextKind: {
    ...ui.type.caption,
    color: ui.color.inkMuted,
    marginTop: space.sm,
    textAlign: 'center',
  },
  preview: {
    backgroundColor: ui.color.skeleton,
    borderRadius: ui.radius.photo,
  },
  root: { backgroundColor: ui.color.canvas, flex: 1 },
  scrollContent: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 520,
    paddingBottom: space.sm,
    width: '100%',
  },
  shutter: {
    alignItems: 'center',
    borderColor: ui.color.ink,
    borderRadius: shutterSize / 2,
    borderWidth: 3,
    height: shutterSize,
    justifyContent: 'center',
    width: shutterSize,
  },
  shutterDisabled: { opacity: 0.35 },
  shutterDisc: {
    backgroundColor: ui.color.ink,
    borderRadius: (shutterSize - 14) / 2,
    height: shutterSize - 14,
    width: shutterSize - 14,
  },
  shutterDiscGif: { alignItems: 'center', backgroundColor: '#FF1FD8', justifyContent: 'center' },
  shutterGifText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  modeChip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 },
  modeChipSelected: { backgroundColor: ui.color.ink },
  modeRow: { alignSelf: 'center', flexDirection: 'row', gap: 4, marginTop: space.sm },
  modeText: { color: ui.color.inkSoft, fontSize: 14, fontWeight: '700' },
  modeTextSelected: { color: '#FFFFFF' },
  shutterRow: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space.md,
  },
  shutterSide: { alignItems: 'flex-start', flex: 1 },
  targetChip: {
    alignItems: 'center',
    borderColor: ui.color.hairline,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    maxWidth: '100%',
    minHeight: 44,
    paddingHorizontal: space.md - 2,
  },
  targetChipSelected: { backgroundColor: ui.color.ink, borderColor: ui.color.ink },
  targetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  targetText: { color: ui.color.ink, flexShrink: 1, fontSize: 15, fontWeight: '600' },
  targetTextSelected: { color: ui.color.surface },
  targets: { alignSelf: 'center', gap: space.xs, marginTop: space.sm + 2 },
  targetsLabel: { ...ui.type.caption, color: ui.color.inkMuted },
  shutterSideEnd: { alignItems: 'flex-end' },
  zoomChip: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  zoomChipSelected: { backgroundColor: '#ffffff' },
  zoomRow: {
    alignSelf: 'center',
    bottom: space.sm + 2,
    flexDirection: 'row',
    gap: space.xs,
    position: 'absolute',
  },
  zoomText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  zoomTextSelected: { color: ui.color.ink },
});
