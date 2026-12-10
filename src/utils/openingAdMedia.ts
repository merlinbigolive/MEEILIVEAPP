export const MAX_OPENING_AD_BYTES = 5 * 1024 * 1024; // Strictly 5 MB max
export const MAX_OPENING_AD_VIDEO_SECONDS = 10; // Strictly 10 seconds max

const DB_NAME = 'meei_opening_ads_db_v1';
const STORE_NAME = 'ad_media_blobs';

export interface ValidatedOpeningAdFile {
  mediaKind: 'photo' | 'video';
  fileName: string;
  sizeBytes: number;
  durationSec: number;
  previewDataUrl: string;
  blob: File;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB unavailable'));
  });
}

export async function saveOpeningAdBlob(mediaKey: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, mediaKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal if browser restricts IndexedDB
  }
}

export async function loadOpeningAdBlobUrl(mediaKey: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(mediaKey);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (blob instanceof Blob) {
      return URL.createObjectURL(blob);
    }
    return null;
  } catch {
    return null;
  }
}

function compressPhotoToPreviewDataUrl(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.76);
        resolve(compressed.length <= 420000 ? compressed : '');
      };
      img.onerror = () => resolve('');
      img.src = src;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function readVideoDurationAndPoster(file: File): Promise<{ durationSec: number; posterDataUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      // Try capturing a compact poster frame for admin preview
      const targetTime = Math.min(0.4, Math.max(0, durationSec / 3));
      video.currentTime = targetTime;
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 720 / Math.max(video.videoWidth || 720, video.videoHeight || 1280));
          canvas.width = Math.max(1, Math.round((video.videoWidth || 360) * scale));
          canvas.height = Math.max(1, Math.round((video.videoHeight || 640) * scale));
          const ctx = canvas.getContext('2d');
          let posterDataUrl = '';
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const data = canvas.toDataURL('image/jpeg', 0.7);
            if (data.length <= 380000) posterDataUrl = data;
          }
          cleanup();
          resolve({ durationSec, posterDataUrl });
        } catch {
          cleanup();
          resolve({ durationSec, posterDataUrl: '' });
        }
      };
      // Fallback if seek never fires quickly
      setTimeout(() => {
        cleanup();
        resolve({ durationSec, posterDataUrl: '' });
      }, 1200);
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Could not read video metadata. Please use a valid MP4/WebM video under 10s & 5MB.'));
    };

    video.src = objectUrl;
  });
}

export async function validateOpeningAdFile(file: File): Promise<ValidatedOpeningAdFile> {
  if (file.size > MAX_OPENING_AD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(2);
    throw new Error(`File size is ${mb} MB. Maximum allowed size is 5 MB.`);
  }

  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');

  if (!isVideo && !isImage) {
    throw new Error('Please upload a full-size banner photo (JPG/PNG/WebP) or video (MP4/WebM).');
  }

  if (isVideo) {
    const { durationSec, posterDataUrl } = await readVideoDurationAndPoster(file);
    if (durationSec > MAX_OPENING_AD_VIDEO_SECONDS) {
      throw new Error(
        `Video duration is ${durationSec.toFixed(1)}s. Maximum allowed duration is 10 seconds.`
      );
    }
    return {
      mediaKind: 'video',
      fileName: file.name.slice(0, 140),
      sizeBytes: file.size,
      durationSec: Math.round(durationSec * 10) / 10,
      previewDataUrl: posterDataUrl,
      blob: file,
    };
  }

  const previewDataUrl = await compressPhotoToPreviewDataUrl(file);
  return {
    mediaKind: 'photo',
    fileName: file.name.slice(0, 140),
    sizeBytes: file.size,
    durationSec: 0,
    previewDataUrl,
    blob: file,
  };
}
