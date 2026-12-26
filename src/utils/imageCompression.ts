import { MAX_LOGO_DATA_URL_LENGTH, isSafeLogoDataUrl } from './backupSchema';

const ALLOWED_INPUT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_INPUT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB source guard
const DEFAULT_MAX_DIMENSION = 480;

export interface LogoCompressionResult {
  ok: true;
  dataUrl: string;
  approximateBytes: number;
  width: number;
  height: number;
}

export interface LogoCompressionError {
  ok: false;
  error: string;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const payload = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.floor((payload.length * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image could not be decoded.'));
    img.src = src;
  });
}

/**
 * Compresses and rasterizes a user-uploaded logo via HTML Canvas to <= ~200 KB base64
 * to protect the browser's ~5 MB localStorage quota and block SVG script payloads.
 */
export async function compressLogoFile(
  file: File,
  maxDimension = DEFAULT_MAX_DIMENSION,
  maxBinaryBytes = 200 * 1024,
): Promise<LogoCompressionResult | LogoCompressionError> {
  if (!ALLOWED_INPUT_TYPES.has(file.type)) {
    return {
      ok: false,
      error: 'Please upload a PNG, JPEG, or WebP image (SVG is disabled for security).',
    };
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    return {
      ok: false,
      error: 'Source image is too large (max 10 MB before compression).',
    };
  }

  let dataUrl: string;
  let img: HTMLImageElement;
  try {
    const sourceUrl = await readFileAsDataUrl(file);
    img = await loadImage(sourceUrl);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to process image.',
    };
  }

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { ok: false, error: 'Image dimensions are invalid.' };
  }

  let scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { ok: false, error: 'Canvas 2D context is unavailable in this browser.' };
  }

  // Try WebP first (supports alpha + compact), then JPEG with white backdrop fallback.
  const formats: ReadonlyArray<{ mime: 'image/webp' | 'image/jpeg'; fillBg: boolean }> = [
    { mime: 'image/webp', fillBg: false },
    { mime: 'image/jpeg', fillBg: true },
  ];
  const qualities = [0.86, 0.72, 0.58, 0.44];

  for (let pass = 0; pass < 3; pass += 1) {
    const targetW = Math.max(1, Math.round(naturalWidth * scale));
    const targetH = Math.max(1, Math.round(naturalHeight * scale));
    canvas.width = targetW;
    canvas.height = targetH;

    for (const fmt of formats) {
      ctx.clearRect(0, 0, targetW, targetH);
      if (fmt.fillBg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const quality of qualities) {
        dataUrl = canvas.toDataURL(fmt.mime, quality);
        if (!isSafeLogoDataUrl(dataUrl)) continue;
        const approxBytes = estimateBase64Bytes(dataUrl);
        if (approxBytes <= maxBinaryBytes && dataUrl.length <= MAX_LOGO_DATA_URL_LENGTH) {
          return {
            ok: true,
            dataUrl,
            approximateBytes: approxBytes,
            width: targetW,
            height: targetH,
          };
        }
      }
    }

    scale *= 0.7;
  }

  return {
    ok: false,
    error: 'Could not compress logo under 200 KB. Please choose a simpler or smaller image.',
  };
}
