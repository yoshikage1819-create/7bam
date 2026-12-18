// Camera: GIFs only. Eight frames become a boomerang loop GIF. Back or front
// camera, four lenses (see cameraLenses.ts; 0.5x is the real ultra wide
// camera where the browser offers it) and retro camera looks that are baked
// into every frame.
// Without a camera (a computer without one, or no permission) a sample scene
// drawn here stands in, so the looks can still be tried.

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { findUltraWideCamera, lensZoom, lenses, type Lens } from './cameraLenses';
import { cameraStartTimeoutMs, classifyCameraError, coverCropRect, type CameraErrorKind } from './cameraLogic';
import type { GroupApi } from './groupApi';
import type { GroupSummary } from './groupApiMapping';
import { errorMessage } from './groupLogic';
import { createUuid, errorCodeOf } from './groupUi';
import { gifTheme } from './gifTheme';
import { gifFileName, postTargetChoices, postToGroups } from './gifPostTargets';
import { encodeLoopGif, loopGifSettings, type GifFrame } from './loopGif';
import { toggleTarget } from './postTargets';
import {
  dateStampText,
  defaultRetroFilterId,
  filterPixels,
  findRetroFilter,
  lowResolution,
  retroFilters,
  video8DateText,
  video8TimeText,
  type RetroFilter,
  type RetroFilterId,
} from './retroFilters';

type Facing = 'environment' | 'user';
const frameCount = loopGifSettings.frameCount;
const { height: outHeight, width: outWidth } = loopGifSettings;

type Source = { kind: 'camera'; video: HTMLVideoElement } | { kind: 'sample' };

// Puts the GIF on the phone: the share sheet on a phone ("画像を保存" puts it
// in Photos), a download on a computer. Runs straight from the tap, because
// Safari only opens the share sheet right after one. Resolves false when the
// share sheet was closed without saving.
function saveGif(dataUri: string): Promise<boolean> {
  const name = gifFileName(new Date());
  const binary = atob(dataUri.slice(dataUri.indexOf(',') + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const blob = new Blob([bytes], { type: 'image/gif' });
  const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (phone && typeof File === 'function' && typeof navigator.share === 'function') {
    const file = new File([blob], name, { type: 'image/gif' });
    if (navigator.canShare?.({ files: [file] })) {
      return navigator.share({ files: [file] }).then(
        () => true,
        (error: unknown) => (error instanceof Error && error.name === 'AbortError' ? false : download(blob, name)),
      );
    }
  }
  return Promise.resolve(download(blob, name));
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
type Phase = 'starting' | 'ready' | 'shooting' | 'done' | 'posting';

// A small moving scene of our own: sky, sun, sea and a bouncing ball.
function drawSample(context: CanvasRenderingContext2D, width: number, height: number, time: number) {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#ff9a5a');
  sky.addColorStop(0.55, '#ffd3a1');
  sky.addColorStop(0.56, '#2f7bbf');
  sky.addColorStop(1, '#174a7c');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  const t = time / 1000;
  context.fillStyle = '#fff3c4';
  context.beginPath();
  context.arc(width * 0.5, height * (0.5 - 0.04 * Math.sin(t * 2)), width * 0.16, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = 'rgba(255,255,255,0.55)';
  context.lineWidth = Math.max(2, width * 0.012);
  for (let row = 0; row < 6; row += 1) {
    const y = height * (0.6 + row * 0.07);
    context.beginPath();
    for (let x = 0; x <= width; x += width / 24) {
      const wave = Math.sin(x / (width * 0.08) + t * 3 + row) * height * 0.008;
      if (x === 0) context.moveTo(x, y + wave);
      else context.lineTo(x, y + wave);
    }
    context.stroke();
  }
  const bounce = Math.abs(Math.sin(t * 3.2));
  context.fillStyle = '#ff3b7f';
  context.beginPath();
  context.arc(width * (0.25 + 0.5 * ((t * 0.25) % 1)), height * (0.88 - bounce * 0.2), width * 0.06, 0, Math.PI * 2);
  context.fill();
}

function drawOverlay(context: CanvasRenderingContext2D, filter: RetroFilter, width: number, height: number, elapsed: number) {
  const now = new Date();
  if (filter.overlay === 'date-stamp') {
    context.font = `bold ${width * 0.055}px ui-monospace, monospace`;
    context.fillStyle = '#ff9d2e';
    context.shadowColor = '#ff6a00';
    context.shadowBlur = 4;
    context.textAlign = 'right';
    context.fillText(dateStampText(now), width * 0.94, height * 0.95);
    context.shadowBlur = 0;
  }
  if (filter.overlay === 'video8') {
    context.fillStyle = 'rgba(0,0,0,0.13)';
    for (let y = 0; y < height; y += 3) context.fillRect(0, y, width, 1);
    context.font = `${width * 0.05}px ui-monospace, monospace`;
    context.fillStyle = '#ffffff';
    context.shadowColor = '#000000';
    context.shadowBlur = 3;
    context.textAlign = 'left';
    context.fillText('▶ PLAY', width * 0.06, height * 0.08);
    context.fillText(video8DateText(now), width * 0.06, height * 0.95);
    context.textAlign = 'right';
    context.fillText(video8TimeText(elapsed), width * 0.94, height * 0.95);
    context.shadowBlur = 0;
  }
}

export function GifCamera({
  api,
  groupId,
  groupName,
  groups,
  onPosted,
}: {
  api: GroupApi;
  groupId: string;
  groupName: string;
  groups: readonly GroupSummary[];
  // count: how many Groups the GIF went to.
  onPosted: (count: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lowRef = useRef<HTMLCanvasElement | null>(null);
  const sourceRef = useRef<Source | undefined>(undefined);
  const [sourceKind, setSourceKind] = useState<'camera' | 'sample' | undefined>();
  const [cameraProblem, setCameraProblem] = useState<CameraErrorKind | undefined>();
  const [phase, setPhase] = useState<Phase>('starting');
  const phaseRef = useRef<Phase>('starting');
  const [filterId, setFilterId] = useState<RetroFilterId>(defaultRetroFilterId);
  const filterRef = useRef(findRetroFilter(defaultRetroFilterId));
  const [lens, setLens] = useState<Lens>(1);
  const lensRef = useRef<Lens>(1);
  const [facing, setFacing] = useState<Facing>('environment');
  const facingRef = useRef<Facing>('environment');
  // The back ultra wide camera: undefined until looked for, null if none.
  const [ultraWideId, setUltraWideId] = useState<string | null | undefined>(undefined);
  const ultraWideRef = useRef<string | null | undefined>(undefined);
  // True while the picture comes from the ultra wide camera itself.
  const onUltraWideRef = useRef(false);
  const deviceId = facing === 'environment' && lens === 0.5 && typeof ultraWideId === 'string' ? ultraWideId : undefined;
  const [taken, setTaken] = useState(0);
  const [gif, setGif] = useState<string | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  // One post id per Group for the GIF on screen, kept across retries.
  const postIdsRef = useRef<Record<string, string>>({});
  const [targets, setTargets] = useState<string[]>([groupId]);
  const [posted, setPosted] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const choices = postTargetChoices(groups, groupId, groupName);

  const changePhase = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  // Opens the camera; on failure (or after a while) the sample scene is used.
  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | undefined;
    const switchToSample = (problem: CameraErrorKind) => {
      if (cancelled || sourceRef.current) return;
      sourceRef.current = { kind: 'sample' };
      setSourceKind('sample');
      setCameraProblem(problem);
      changePhase('ready');
    };
    const devices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!devices || typeof devices.getUserMedia !== 'function') {
      switchToSample('no-camera');
      return undefined;
    }
    const timer = setTimeout(() => switchToSample('failed'), cameraStartTimeoutMs);
    // Large enough that 3x still has more pixels than the GIF.
    const size = { height: { ideal: 1920 }, width: { ideal: 1440 } };
    devices
      .getUserMedia({
        audio: false,
        video: deviceId ? { deviceId: { exact: deviceId }, ...size } : { facingMode: { ideal: facing }, ...size },
      })
      .then(
        (opened) => {
          if (cancelled) {
            for (const track of opened.getTracks()) track.stop();
            return;
          }
          stream = opened;
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = opened;
          video.play().then(
            () => {
              clearTimeout(timer);
              if (cancelled || sourceRef.current) return;
              sourceRef.current = { kind: 'camera', video };
              onUltraWideRef.current = Boolean(deviceId);
              setSourceKind('camera');
              changePhase('ready');
              // Camera names are only shown once the camera is allowed.
              if (ultraWideRef.current === undefined && typeof devices.enumerateDevices === 'function') {
                devices.enumerateDevices().then(
                  (list) => {
                    const found = findUltraWideCamera(list) ?? null;
                    ultraWideRef.current = found;
                    setUltraWideId(found);
                  },
                  () => {
                    ultraWideRef.current = null;
                    setUltraWideId(null);
                  },
                );
              }
            },
            () => switchToSample('failed'),
          );
        },
        (error: unknown) => {
          clearTimeout(timer);
          if (deviceId && !cancelled) {
            // The ultra wide camera would not open: cut 0.5x from the main one.
            ultraWideRef.current = null;
            setUltraWideId(null);
            return;
          }
          switchToSample(classifyCameraError(error));
        },
      );
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (stream) for (const track of stream.getTracks()) track.stop();
      sourceRef.current = undefined;
    };
  }, [facing, deviceId]);

  const flip = () => {
    if (phaseRef.current !== 'ready' || sourceRef.current?.kind !== 'camera') return;
    const next: Facing = facingRef.current === 'environment' ? 'user' : 'environment';
    facingRef.current = next;
    changePhase('starting');
    setFacing(next);
  };

  // Draws one frame with the current lens and look into the visible canvas.
  const renderFrame = (elapsed: number) => {
    const canvas = canvasRef.current;
    const source = sourceRef.current;
    if (!canvas || !source) return false;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return false;
    const filter = filterRef.current;
    const low = (lowRef.current ??= document.createElement('canvas'));
    const size = lowResolution(filter, outWidth, outHeight);
    low.width = size.width;
    low.height = size.height;
    const lowContext = low.getContext('2d', { willReadFrequently: true });
    if (!lowContext) return false;
    lowContext.imageSmoothingEnabled = true;
    lowContext.imageSmoothingQuality = 'high';
    const realUltraWide = source.kind === 'camera' && facingRef.current === 'environment' && typeof ultraWideRef.current === 'string';
    const zoom = lensZoom(lensRef.current, realUltraWide);
    // The front camera is shown and kept like a mirror, as phone cameras show it.
    const mirror = source.kind === 'camera' && facingRef.current === 'user';
    if (source.kind === 'camera') {
      const { video } = source;
      const cover = coverCropRect(video.videoWidth, video.videoHeight);
      if (!cover) return false;
      const width = cover.width / zoom;
      const height = cover.height / zoom;
      lowContext.save();
      if (mirror) {
        lowContext.translate(size.width, 0);
        lowContext.scale(-1, 1);
      }
      lowContext.drawImage(
        video,
        cover.x + (cover.width - width) / 2,
        cover.y + (cover.height - height) / 2,
        width,
        height,
        0,
        0,
        size.width,
        size.height,
      );
      lowContext.restore();
    } else {
      lowContext.save();
      lowContext.translate(size.width / 2, size.height / 2);
      lowContext.scale(zoom, zoom);
      lowContext.translate(-size.width / 2, -size.height / 2);
      drawSample(lowContext, size.width, size.height, performance.now());
      lowContext.restore();
    }
    const pixels = lowContext.getImageData(0, 0, size.width, size.height);
    filterPixels(filter, pixels.data, size.width, size.height, lensRef.current === 0.5 && !onUltraWideRef.current);
    lowContext.putImageData(pixels, 0, 0);
    // The plain look is a normal photo, only a little smaller: smooth it up.
    context.imageSmoothingEnabled = filter.id === 'plain';
    context.imageSmoothingQuality = 'high';
    context.drawImage(low, 0, 0, outWidth, outHeight);
    drawOverlay(context, filter, outWidth, outHeight, elapsed);
    return true;
  };

  // The live preview, about 15 frames a second while waiting to shoot.
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      if (phaseRef.current === 'ready' && time - last > 66) {
        last = time;
        renderFrame(0);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // renderFrame reads refs only.
  }, []);

  const shoot = () => {
    if (phaseRef.current !== 'ready') return;
    changePhase('shooting');
    setMessage(undefined);
    const frames: GifFrame[] = [];
    const started = performance.now();
    const take = () => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !context || !renderFrame(performance.now() - started)) {
        changePhase('ready');
        setTaken(0);
        setMessage('撮影できませんでした。もう一度ためしてください。');
        return;
      }
      frames.push({ data: context.getImageData(0, 0, outWidth, outHeight).data, height: outHeight, width: outWidth });
      setTaken(frames.length);
      if (frames.length < frameCount) {
        setTimeout(take, 125);
        return;
      }
      const uri = encodeLoopGif(frames);
      if (!uri) {
        changePhase('ready');
        setTaken(0);
        setMessage('GIFを作れませんでした。もう一度ためしてください。');
        return;
      }
      postIdsRef.current = {};
      setPosted([]);
      setSaved(false);
      setGif(uri);
      changePhase('done');
    };
    take();
  };

  const retake = () => {
    setGif(undefined);
    setTaken(0);
    setMessage(undefined);
    postIdsRef.current = {};
    setPosted([]);
    setSaved(false);
    changePhase('ready');
  };

  const post = () => {
    if (!gif || phaseRef.current !== 'done' || targets.length === 0) return;
    changePhase('posting');
    setMessage(undefined);
    const postIdFor = (id: string) => (postIdsRef.current[id] ??= createUuid());
    const upload = (id: string, postId: string) => api.uploadPost(id, gif, postId);
    void postToGroups(upload, targets, posted, postIdFor).then((result) => {
      if (result.failed.length === 0) {
        setGif(undefined);
        setTaken(0);
        setPosted([]);
        changePhase('ready');
        onPosted(result.posted.length);
        return;
      }
      // The Groups that took it keep a check; 投稿する again sends the rest.
      setPosted(result.posted);
      changePhase('done');
      const names = result.failed
        .map((failure) => choices.find((group) => group.id === failure.groupId)?.name ?? '')
        .join('、');
      setMessage(`${names}：${errorMessage(errorCodeOf(result.failed[0].error), 'post')}`);
    });
  };

  const save = () => {
    if (!gif) return;
    saveGif(gif).then(
      (done) => {
        if (done) setSaved(true);
      },
      () => setMessage('保存できませんでした。もう一度ためしてください。'),
    );
  };

  const done = phase === 'done' || phase === 'posting';

  return (
    <div style={styles.root} data-testid="gif-camera">
      <div style={styles.head}>
        <b>GIF</b>
        <span style={styles.headNote}>{frameCount}コマ</span>
      </div>
      <div style={styles.finder}>
        <video autoPlay muted playsInline ref={videoRef} style={styles.video} />
        <canvas
          aria-label="カメラのプレビュー"
          data-testid="gif-camera-preview"
          height={outHeight}
          ref={canvasRef}
          style={{
            ...styles.canvas,
            imageRendering: filterId === 'plain' ? 'auto' : 'pixelated',
            visibility: done ? 'hidden' : 'visible',
          }}
          width={outWidth}
        />
        {gif ? <img alt="撮ったGIF" data-testid="gif-camera-result" src={gif}
            style={{ ...styles.result, imageRendering: filterId === 'plain' ? 'auto' : 'pixelated' }}
          /> : null}
        {phase === 'starting' ? <p style={styles.starting}>カメラを準備しています</p> : null}
        {!done ? (
          <div role="radiogroup" aria-label="レンズ" style={styles.lens}>
            {lenses.map((value) => (
              <button
                aria-checked={lens === value}
                data-testid={`gif-camera-lens-${value}`}
                key={value}
                onClick={() => {
                  const switchesCamera =
                    facingRef.current === 'environment' &&
                    typeof ultraWideRef.current === 'string' &&
                    (value === 0.5) !== (lensRef.current === 0.5);
                  if (switchesCamera && phaseRef.current !== 'ready') return;
                  if (switchesCamera) changePhase('starting');
                  lensRef.current = value;
                  setLens(value);
                }}
                role="radio"
                style={{ ...styles.lensButton, ...(lens === value ? styles.lensOn : null) }}
                type="button"
              >
                {value}×
              </button>
            ))}
          </div>
        ) : null}
        <div aria-hidden style={styles.dots}>
          {Array.from({ length: frameCount }, (_, index) => (
            <i key={index} style={{ ...styles.dot, ...(index < taken ? styles.dotOn : null) }} />
          ))}
        </div>
      </div>
      {sourceKind === 'sample' ? (
        <p style={styles.sampleNote} data-testid="gif-camera-sample">
          {cameraProblem === 'denied'
            ? 'カメラが許可されていないので、サンプルの映像で試せます。'
            : 'カメラが使えないので、サンプルの映像で試せます。'}
        </p>
      ) : null}
      {done ? (
        <div aria-label="投稿先" data-testid="gif-camera-targets" role="group" style={styles.filters}>
          <span style={styles.targetsLabel}>投稿先</span>
          {choices.map((group) => {
            const on = targets.includes(group.id);
            const sent = posted.includes(group.id);
            return (
              <button
                aria-pressed={on}
                data-testid={`gif-camera-target-${group.id}`}
                disabled={phase === 'posting' || sent}
                key={group.id}
                onClick={() => setTargets((current) => toggleTarget(current, group.id, posted))}
                style={{ ...styles.filter, ...(on ? styles.filterOn : null), ...(sent ? styles.targetSent : null) }}
                type="button"
              >
                {sent ? '✓ ' : ''}
                {group.name}
              </button>
            );
          })}
        </div>
      ) : (
        <div role="radiogroup" aria-label="フィルター" style={styles.filters}>
          {retroFilters.map((filter) => (
            <button
              aria-checked={filter.id === filterId}
              data-testid={`gif-camera-filter-${filter.id}`}
              disabled={done || phase === 'shooting'}
              key={filter.id}
              onClick={() => {
                filterRef.current = filter;
                setFilterId(filter.id);
              }}
              role="radio"
              style={{ ...styles.filter, ...(filter.id === filterId ? styles.filterOn : null) }}
              type="button"
            >
              {filter.label}
            </button>
          ))}
        </div>
      )}
      {message ? (
        <p role="alert" style={styles.message}>
          {message}
        </p>
      ) : null}
      <div style={styles.foot}>
        {done ? (
          <button disabled={phase === 'posting'} onClick={retake} style={styles.sub} type="button" data-testid="gif-camera-retake">
            撮り直す
          </button>
        ) : (
          <span />
        )}
        {done ? (
          <button
            aria-label="端末に保存"
            data-testid="gif-camera-save"
            disabled={phase === 'posting'}
            onClick={save}
            style={styles.save}
            type="button"
          >
            <svg aria-hidden fill="none" height="20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="20">
              <path d="M12 4v11" />
              <path d="M7 10.5l5 5 5-5" />
              <path d="M5 19.5h14" />
            </svg>
            {saved ? '保存済み' : '保存'}
          </button>
        ) : (
          <button
            aria-label="GIFを撮る"
            data-testid="gif-camera-shutter"
            disabled={phase !== 'ready'}
            onClick={shoot}
            style={styles.shutter}
            type="button"
          >
            <i
              style={{
                ...styles.shutterDisc,
                ...(phase === 'shooting' ? styles.shutterShooting : null),
                opacity: phase === 'starting' ? 0.4 : 1,
              }}
            />
          </button>
        )}
        {done ? (
          <button
            disabled={phase === 'posting' || targets.length === 0}
            onClick={post}
            style={{ ...styles.sub, ...styles.go }}
            type="button"
            data-testid="gif-camera-post"
          >
            {phase === 'posting' ? '投稿しています' : '投稿する'}
          </button>
        ) : sourceKind === 'camera' ? (
          <button
            aria-label={facing === 'environment' ? '内側のカメラにする' : '外側のカメラにする'}
            data-testid="gif-camera-flip"
            disabled={phase !== 'ready'}
            onClick={flip}
            style={styles.flip}
            type="button"
          >
            <svg aria-hidden fill="none" height="22" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24" width="22">
              <path d="M4 9a8 8 0 0 1 14.3-3.3L20 8" />
              <path d="M20 3v5h-5" />
              <path d="M20 15a8 8 0 0 1-14.3 3.3L4 16" />
              <path d="M4 21v-5h5" />
            </svg>
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

const styles = {
  canvas: { display: 'block', height: '100%', imageRendering: 'pixelated', inset: 0, position: 'absolute', width: '100%' },
  dot: { background: 'rgba(255,255,255,0.33)', borderRadius: '50%', display: 'block', height: 7, width: 7 },
  dotOn: { background: '#ffffff' },
  dots: { bottom: 14, display: 'flex', gap: 6, justifyContent: 'center', left: 0, position: 'absolute', right: 0 },
  filter: {
    background: 'none',
    border: 0,
    borderRadius: 99,
    color: 'rgba(255,255,255,0.6)',
    cursor: 'pointer',
    flex: 'none',
    font: 'inherit',
    fontSize: 13,
    minHeight: 36,
    padding: '0 12px',
  },
  filterOn: { background: '#ffffff', color: '#111111', fontWeight: 600 },
  filters: {
    boxSizing: 'border-box',
    display: 'flex',
    flex: 'none',
    gap: 4,
    overflowX: 'auto',
    padding: '12px 14px 2px',
    scrollbarWidth: 'none',
    width: '100%',
  },
  finder: {
    aspectRatio: '3 / 4',
    background: '#222222',
    borderRadius: 6,
    flex: 'none',
    overflow: 'hidden',
    position: 'relative',
    width: 'min(calc(100% - 32px), calc((100dvh - 320px) * 0.75))',
  },
  foot: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    marginTop: 'auto',
    padding: '12px 26px 0',
    width: '100%',
  },
  save: {
    alignItems: 'center',
    background: 'rgba(255,255,255,0.12)',
    border: 0,
    borderRadius: 99,
    color: '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    font: 'inherit',
    fontSize: 14,
    gap: 6,
    minHeight: 44,
    padding: '0 16px',
  },
  targetSent: { opacity: 0.6 },
  targetsLabel: { alignSelf: 'center', color: 'rgba(255,255,255,0.55)', flex: 'none', fontSize: 13, padding: '0 6px 0 4px' },
  go: { background: '#ffffff', borderRadius: 99, color: '#111111', fontWeight: 700, justifySelf: 'end', padding: '0 18px' },
  head: {
    alignItems: 'baseline',
    boxSizing: 'border-box',
    display: 'flex',
    fontSize: 14,
    justifyContent: 'space-between',
    padding: '0 18px 10px',
    width: '100%',
  },
  headNote: { color: 'rgba(255,255,255,0.55)', fontSize: 13 },
  lens: {
    background: 'rgba(0,0,0,0.4)',
    borderRadius: 99,
    bottom: 34,
    display: 'flex',
    gap: 6,
    left: '50%',
    padding: 4,
    position: 'absolute',
    transform: 'translateX(-50%)',
  },
  lensButton: {
    background: 'none',
    border: 0,
    borderRadius: '50%',
    color: '#ffffff',
    cursor: 'pointer',
    font: 'inherit',
    fontSize: 12,
    fontWeight: 600,
    height: 38,
    width: 38,
  },
  flip: {
    alignItems: 'center',
    background: 'rgba(255,255,255,0.12)',
    border: 0,
    borderRadius: '50%',
    color: '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    height: 48,
    justifyContent: 'center',
    justifySelf: 'center',
    width: 48,
  },
  lensOn: { background: 'rgba(255,255,255,0.18)', color: '#ffd84a' },
  message: { color: '#ffb4a8', fontSize: 13, margin: '8px 18px 0', textAlign: 'center' },
  result: { display: 'block', height: '100%', imageRendering: 'pixelated', inset: 0, objectFit: 'cover', position: 'absolute', width: '100%' },
  root: {
    alignItems: 'center',
    background: gifTheme.cameraBackground,
    boxSizing: 'border-box',
    color: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: gifTheme.font,
    height: '100%',
    padding: 'calc(env(safe-area-inset-top, 0px) + 12px) 0 calc(max(env(safe-area-inset-bottom, 0px), 10px) + 64px)',
    width: '100%',
  },
  sampleNote: { color: 'rgba(255,255,255,0.6)', fontSize: 12, margin: '8px 18px 0', textAlign: 'center' },
  shutter: {
    alignItems: 'center',
    background: 'none',
    border: '4px solid #ffffff',
    borderRadius: '50%',
    boxSizing: 'border-box',
    cursor: 'pointer',
    display: 'flex',
    height: 70,
    justifyContent: 'center',
    padding: 0,
    width: 70,
  },
  shutterDisc: { background: '#ffffff', borderRadius: '50%', display: 'block', height: 54, transition: 'transform .15s', width: 54 },
  shutterShooting: { background: '#ff3b30', borderRadius: 8, transform: 'scale(0.6)' },
  starting: { color: 'rgba(255,255,255,0.7)', fontSize: 13, left: 0, position: 'absolute', right: 0, textAlign: 'center', top: '45%' },
  sub: {
    background: 'none',
    border: 0,
    color: 'rgba(255,255,255,0.8)',
    cursor: 'pointer',
    font: 'inherit',
    fontSize: 14,
    justifySelf: 'start',
    minHeight: 44,
  },
  // Under the canvas: some phones stop updating a video that is not on screen.
  video: { height: '100%', inset: 0, objectFit: 'cover', pointerEvents: 'none', position: 'absolute', width: '100%' },
} satisfies Record<string, CSSProperties>;
