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
    document.body.appendChild(input);
    input.click();
  });
}

async function resizeToDataUri(file: Blob): Promise<string | undefined> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxEdgePixels / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', jpegQuality);
  } finally {
    bitmap.close();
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
