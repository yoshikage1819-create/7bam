// Camera: GIFs only. Eight frames become a boomerang loop GIF. Two lenses
// (0.5x shows the whole picture, 1x a closer middle part) and retro camera
// looks that are baked into every frame before the GIF is made.
// Without a camera (a computer without one, or no permission) a sample scene
// drawn here stands in, so the looks can still be tried.

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { cameraStartTimeoutMs, classifyCameraError, coverCropRect, type CameraErrorKind } from './cameraLogic';
import type { GroupApi } from './groupApi';
import { errorMessage } from './groupLogic';
import { createUuid, errorCodeOf } from './groupUi';
import { gifTheme } from './gifTheme';
import { encodeLoopGif, loopGifSettings, type GifFrame } from './loopGif';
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

type Lens = 0.5 | 1;
// 1x shows the middle part of the picture, this much closer than 0.5x.
const closeUp = 1.45;
const frameCount = loopGifSettings.frameCount;
const { height: outHeight, width: outWidth } = loopGifSettings;

type Source = { kind: 'camera'; video: HTMLVideoElement } | { kind: 'sample' };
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
  onPosted,
}: {
  api: GroupApi;
  groupId: string;
  onPosted: () => void;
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
  const [taken, setTaken] = useState(0);
  const [gif, setGif] = useState<string | undefined>();
  const [message, setMessage] = useState<string | undefined>();
  const postIdRef = useRef<string | undefined>(undefined);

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
    devices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, height: { ideal: 1280 }, width: { ideal: 960 } },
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
              setSourceKind('camera');
              changePhase('ready');
            },
            () => switchToSample('failed'),
          );
        },
        (error: unknown) => {
          clearTimeout(timer);
          switchToSample(classifyCameraError(error));
        },
      );
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (stream) for (const track of stream.getTracks()) track.stop();
      sourceRef.current = undefined;
    };
  }, []);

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
    const zoom = lensRef.current === 1 ? closeUp : 1;
    if (source.kind === 'camera') {
      const { video } = source;
      const cover = coverCropRect(video.videoWidth, video.videoHeight);
      if (!cover) return false;
      const width = cover.width / zoom;
      const height = cover.height / zoom;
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
    } else {
      lowContext.save();
      lowContext.translate(size.width / 2, size.height / 2);
      lowContext.scale(zoom, zoom);
      lowContext.translate(-size.width / 2, -size.height / 2);
      drawSample(lowContext, size.width, size.height, performance.now());
      lowContext.restore();
    }
    const pixels = lowContext.getImageData(0, 0, size.width, size.height);
    filterPixels(filter, pixels.data, size.width, size.height, lensRef.current === 0.5);
    lowContext.putImageData(pixels, 0, 0);
    context.imageSmoothingEnabled = false;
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
      postIdRef.current = createUuid();
      setGif(uri);
      changePhase('done');
    };
    take();
  };

  const retake = () => {
    setGif(undefined);
    setTaken(0);
    setMessage(undefined);
    postIdRef.current = undefined;
    changePhase('ready');
  };

  const post = () => {
    if (!gif || phaseRef.current !== 'done') return;
    changePhase('posting');
    setMessage(undefined);
    api.uploadPost(groupId, gif, postIdRef.current).then(
      () => {
        setGif(undefined);
        setTaken(0);
        changePhase('ready');
        onPosted();
      },
      (error: unknown) => {
        changePhase('done');
        setMessage(errorMessage(errorCodeOf(error), 'post'));
      },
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
          style={{ ...styles.canvas, visibility: done ? 'hidden' : 'visible' }}
          width={outWidth}
        />
        {gif ? <img alt="撮ったGIF" data-testid="gif-camera-result" src={gif} style={styles.result} /> : null}
        {phase === 'starting' ? <p style={styles.starting}>カメラを準備しています</p> : null}
        {!done ? (
          <div role="radiogroup" aria-label="レンズ" style={styles.lens}>
            {([0.5, 1] as const).map((value) => (
              <button
                aria-checked={lens === value}
                data-testid={`gif-camera-lens-${value}`}
                key={value}
                onClick={() => {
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
          <span />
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
            disabled={phase === 'posting'}
            onClick={post}
            style={{ ...styles.sub, ...styles.go }}
            type="button"
            data-testid="gif-camera-post"
          >
            {phase === 'posting' ? '投稿しています' : '投稿する'}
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
