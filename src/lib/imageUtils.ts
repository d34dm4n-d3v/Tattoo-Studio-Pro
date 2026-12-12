/**
 * Compresses an image data URL into a crisp WebP/JPEG payload safely under Firestore's 1MB document ceiling
 * while keeping full-resolution PNG/data available for immediate client download.
 */
export async function compressForGalleryStorage(
  dataUrl: string,
  maxDimension = 1024,
  maxBytesLength = 650_000,
): Promise<string> {
  if (dataUrl.length <= maxBytesLength) {
    return dataUrl;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const qualities = [0.85, 0.72, 0.58, 0.45];
      for (const q of qualities) {
        const compressed = canvas.toDataURL('image/jpeg', q);
        if (compressed.length <= maxBytesLength) {
          resolve(compressed);
          return;
        }
      }

      // Final tighter downscale if still over limit
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = Math.round(targetWidth * 0.65);
      fallbackCanvas.height = Math.round(targetHeight * 0.65);
      const fbCtx = fallbackCanvas.getContext('2d');
      if (fbCtx) {
        fbCtx.fillStyle = '#09090b';
        fbCtx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
        fbCtx.drawImage(img, 0, 0, fallbackCanvas.width, fallbackCanvas.height);
        resolve(fallbackCanvas.toDataURL('image/jpeg', 0.6));
      } else {
        resolve(canvas.toDataURL('image/jpeg', 0.4));
      }
    };
    img.onerror = () => reject(new Error('Failed to load image for gallery compression.'));
    img.src = dataUrl;
  });
}

export function readFileAsDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve({ dataUrl: reader.result, mimeType: file.type || 'image/png' });
      } else {
        reject(new Error('Failed to read uploaded reference image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded reference image.'));
    reader.readAsDataURL(file);
  });
}

export function triggerImageDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
