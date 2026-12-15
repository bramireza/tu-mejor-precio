import { BarcodeDetector } from 'barcode-detector/ponyfill';
import { Html5QrcodeSupportedFormats } from 'html5-qrcode';

export const BARCODE_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE
];

const DETECTOR_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'qr_code'
];

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function renderVariantCanvas(img, { cropRatio = 1, yOffsetRatio = 0, rotate90 = false, highContrast = false, maxDim = 1400 }) {
  const sw = Math.round(img.naturalWidth * cropRatio);
  const sh = Math.round(img.naturalHeight * cropRatio);
  const sx = Math.round((img.naturalWidth - sw) / 2);
  const sy = Math.min(
    img.naturalHeight - sh,
    Math.max(0, Math.round((img.naturalHeight - sh) / 2 + img.naturalHeight * yOffsetRatio))
  );

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = rotate90 ? dh : dw;
  canvas.height = rotate90 ? dw : dh;
  const ctx = canvas.getContext('2d', { willReadFrequently: highContrast });

  if (rotate90) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  }

  if (highContrast) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const boosted = gray > 145 ? 255 : gray < 95 ? 0 : Math.min(255, Math.max(0, (gray - 120) * 4 + 128));
      d[i] = boosted;
      d[i + 1] = boosted;
      d[i + 2] = boosted;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

export function normalizeScannedCode(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^\d{8,14}$/.test(value)) return value;
  // Extract SKU/EAN from store QR URLs like HTTPS://QR.RIPLEY.COM.PE/2032354082331
  const urlCode = value.match(/(?:^|[/=?&_-])(\d{8,14})(?:$|[/#?&_-])/);
  if (urlCode) return urlCode[1];
  return value;
}

function pickBestBarcode(detections) {
  if (!Array.isArray(detections) || detections.length === 0) return null;
  const cleaned = detections
    .map((d) => ({
      format: d?.format || '',
      value: normalizeScannedCode(d?.rawValue)
    }))
    .filter((d) => d.value.length >= 4);

  if (cleaned.length === 0) return null;

  const numericProduct = cleaned.find((d) => /^\d{8,14}$/.test(d.value));
  if (numericProduct) return numericProduct.value;

  const nonUrl = cleaned.find((d) => !/^https?:\/\//i.test(d.value));
  return (nonUrl || cleaned[0]).value;
}

export async function decodeBarcodeFromPhoto(file) {
  const detector = new BarcodeDetector({ formats: DETECTOR_FORMATS });

  // 1. Direct detection on original File / Blob (fastest with ZXing-C++ WASM)
  try {
    const direct = await detector.detect(file);
    const hit = pickBestBarcode(direct);
    if (hit) return hit;
  } catch {
    // Fallback to canvas variants
  }

  // 2. Scaled, high-contrast, cropped, and rotated variants
  const img = await loadImageFromFile(file);
  const variants = [
    renderVariantCanvas(img, { cropRatio: 1, highContrast: true, maxDim: 1600 }),
    renderVariantCanvas(img, { cropRatio: 0.7, maxDim: 1400 }),
    renderVariantCanvas(img, { cropRatio: 0.7, yOffsetRatio: 0.15, highContrast: true, maxDim: 1400 }),
    renderVariantCanvas(img, { cropRatio: 0.7, rotate90: true, maxDim: 1400 })
  ];

  for (const canvas of variants) {
    try {
      const detections = await detector.detect(canvas);
      const hit = pickBestBarcode(detections);
      if (hit) return hit;
    } catch {
      // Try next variant
    }
  }

  return null;
}
