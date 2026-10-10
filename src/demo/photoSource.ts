// Photo input for the demo. Web only: the browser's own file / camera chooser
// is used and the image never leaves the device. Native is not wired yet.
const maxEdgePixels = 1280;
const jpegQuality = 0.82;

export function isPhotoSourceAvailable() {
  return typeof document !== 'undefined';
}

export function pickPhoto(): Promise<string | undefined> {
  if (typeof document === 'undefined') return Promise.resolve(undefined);

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.setAttribute('data-testid', 'demo-photo-input');
    let settled = false;
    const settle = (value: string | undefined) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        settle(undefined);
        return;
      }
      resizeToDataUri(file).then(settle, () => settle(undefined));
    });
    input.addEventListener('cancel', () => settle(undefined));
    // Safety net for browsers whose file input never fires "cancel". When the chooser closes the window
    // gets focus back; if no file arrived a while after, treat it as closed.
    // The wait is long because a slow pick (cloud photo) can lag the focus.
    {
      const handleFocus = () => {
        window.removeEventListener('focus', handleFocus);
        setTimeout(() => {
          if (!input.files || input.files.length === 0) settle(undefined);
        }, Reflect.has(input, 'oncancel') ? 15000 : 4000);
      };
      window.addEventListener('focus', handleFocus);
    }
    document.body.appendChild(input);
    input.click();
  });
}

type DrawableSource = {
  close: () => void;
  height: number;
  image: CanvasImageSource;
  width: number;
};

// An <img> applies the photo's EXIF rotation in every current browser, which
// createImageBitmap does not do on older iOS, so it is tried first.
function loadDrawable(file: Blob): Promise<DrawableSource> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () =>
      resolve({
        close: () => URL.revokeObjectURL(url),
        height: image.naturalHeight,
        image,
        width: image.naturalWidth,
      });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image decode failed'));
    };
    image.src = url;
  });
}

async function loadDrawableWithFallback(file: Blob): Promise<DrawableSource> {
  try {
    return await loadDrawable(file);
  } catch (error) {
    if (typeof createImageBitmap !== 'function') throw error;
    const bitmap = await createImageBitmap(file);
    return {
      close: () => bitmap.close(),
      height: bitmap.height,
      image: bitmap,
      width: bitmap.width,
    };
  }
}

async function resizeToDataUri(file: Blob): Promise<string | undefined> {
  const source = await loadDrawableWithFallback(file);
  try {
    if (source.width <= 0 || source.height <= 0) return undefined;
    const scale = Math.min(1, maxEdgePixels / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    context.drawImage(source.image, 0, 0, canvas.width, canvas.height);
    const dataUri = canvas.toDataURL('image/jpeg', jpegQuality);
    return dataUri.startsWith('data:image/jpeg') ? dataUri : undefined;
  } finally {
    source.close();
  }
}

// Decodes a base64 data URI by hand: nothing is requested over any connection.
function dataUriToBlob(dataUri: string): Blob | undefined {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUri);
  if (!match) return undefined;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: match[1] });
}

// The centre square of a JPEG data URI, scaled to edge x edge, for a profile icon.
// Resolves undefined (never throws) when the image cannot be read or drawn.
export async function cropSquareJpeg(dataUri: string, edge = 320): Promise<string | undefined> {
  if (typeof document === 'undefined') return undefined;
  try {
    const size = Math.max(1, Math.round(edge));
    const blob = dataUriToBlob(dataUri);
    if (!blob) return undefined;
    const source = await loadDrawableWithFallback(blob);
    try {
      if (source.width <= 0 || source.height <= 0) return undefined;
      const side = Math.min(source.width, source.height);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) return undefined;
      context.drawImage(
        source.image,
        (source.width - side) / 2,
        (source.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );
      const squared = canvas.toDataURL('image/jpeg', 0.85);
      return squared.startsWith('data:image/jpeg') ? squared : undefined;
    } finally {
      source.close();
    }
  } catch {
    return undefined;
  }
}

// A drawn stand-in so the flow can be tried without handing over a real photo.
export function createSamplePhoto(seed: number): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1200;
  const context = canvas.getContext('2d');
  if (!context) return undefined;

  const hue = ((Math.floor(seed) % 12) * 30 + 20) % 360;
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, `hsl(${hue} 45% 78%)`);
  gradient.addColorStop(1, `hsl(${(hue + 40) % 360} 40% 46%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = `hsl(${(hue + 180) % 360} 30% 22% / 0.55)`;
  context.beginPath();
  context.ellipse(
    300 + (seed % 5) * 70,
    820,
    260,
    90,
    -0.35,
    0,
    Math.PI * 2,
  );
  context.fill();

  context.fillStyle = 'rgb(255 255 255 / 0.85)';
  context.font = '600 44px sans-serif';
  context.fillText('sample', 60, 110);
  return canvas.toDataURL('image/jpeg', jpegQuality);
}
