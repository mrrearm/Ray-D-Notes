import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { DEFAULT_LABELS, INITIAL_NOTES, NOTE_COLORS } from '../constants/theme';
import { LayoutMode, Note, NoteAttachment, NoteColorKey } from '../types/note';

const STORAGE_KEYS = {
  NOTES: 'notea_notes_v1',
  LABELS: 'notea_labels_v1',
  LAYOUT: 'notea_layout_v1',
  PIN: 'notea_pin_v1',
};

const IDB_NAME = 'notea_database_v1';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;

export interface DatabaseSnapshot {
  notes: Note[];
  labels: string[];
  pin: string;
  layout: LayoutMode;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// --- IndexedDB durable storage (prevents 5MB localStorage limits in Android WebView) ---

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function hydrateDatabase(): Promise<Partial<DatabaseSnapshot>> {
  const [notes, labels, pin, layout] = await Promise.all([
    idbGet<Note[]>(STORAGE_KEYS.NOTES),
    idbGet<string[]>(STORAGE_KEYS.LABELS),
    idbGet<string>(STORAGE_KEYS.PIN),
    idbGet<LayoutMode>(STORAGE_KEYS.LAYOUT),
  ]);

  const result: Partial<DatabaseSnapshot> = {};
  if (Array.isArray(notes)) result.notes = notes;
  if (Array.isArray(labels)) result.labels = labels;
  if (typeof pin === 'string' && /^\d{4}$/.test(pin)) result.pin = pin;
  if (layout === 'grid' || layout === 'list') result.layout = layout;
  return result;
}

// --- Fast synchronous localStorage helpers + IndexedDB background mirror ---

export function loadNotes(): Note[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTES);
    if (!raw) return INITIAL_NOTES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_NOTES;
    return parsed;
  } catch {
    return INITIAL_NOTES;
  }
}

export function saveNotes(notes: Note[]): void {
  void idbSet(STORAGE_KEYS.NOTES, notes);
  try {
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
  } catch {
    // If localStorage hits 5MB quota due to images, IndexedDB still holds the full database safely.
  }
}

export function loadLabels(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LABELS);
    if (!raw) return DEFAULT_LABELS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_LABELS;
    return parsed;
  } catch {
    return DEFAULT_LABELS;
  }
}

export function saveLabels(labels: string[]): void {
  void idbSet(STORAGE_KEYS.LABELS, labels);
  try {
    localStorage.setItem(STORAGE_KEYS.LABELS, JSON.stringify(labels));
  } catch {
    // Ignore storage error
  }
}

export function loadLayoutMode(): LayoutMode {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.LAYOUT);
    return val === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function saveLayoutMode(mode: LayoutMode): void {
  void idbSet(STORAGE_KEYS.LAYOUT, mode);
  try {
    localStorage.setItem(STORAGE_KEYS.LAYOUT, mode);
  } catch {
    // Ignore
  }
}

export function loadPin(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.PIN) || '1234';
  } catch {
    return '1234';
  }
}

export function savePin(pin: string): void {
  void idbSet(STORAGE_KEYS.PIN, pin);
  try {
    localStorage.setItem(STORAGE_KEYS.PIN, pin);
  } catch {
    // Ignore
  }
}

// --- Backup validation & sanitization ---

const VALID_COLORS = new Set<string>(Object.keys(NOTE_COLORS));

export function parseAndSanitizeBackup(rawText: string): {
  notes: Note[];
  labels?: string[];
  pin?: string;
} | null {
  try {
    const parsed = JSON.parse(rawText);
    const rawNotes: unknown[] | null = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.notes)
        ? parsed.notes
        : null;

    if (!rawNotes) return null;

    const now = Date.now();
    const sanitizedNotes: Note[] = rawNotes
      .filter((item: unknown): item is Record<string, unknown> => !!item && typeof item === 'object')
      .map((item: Record<string, unknown>, idx: number) => {
        const colorKey =
          typeof item.color === 'string' && VALID_COLORS.has(item.color)
            ? (item.color as NoteColorKey)
            : 'obsidian';

        const checklist = Array.isArray(item.checklist)
          ? (item.checklist as unknown[])
              .filter((c: unknown): c is Record<string, unknown> => !!c && typeof c === 'object')
              .map((c: Record<string, unknown>) => ({
                id: typeof c.id === 'string' && c.id ? c.id : generateId('chk'),
                text: typeof c.text === 'string' ? c.text : '',
                checked: Boolean(c.checked),
              }))
          : [];

        const attachments: NoteAttachment[] = Array.isArray(item.attachments)
          ? (item.attachments as unknown[])
              .filter(
                (a: unknown): a is Record<string, unknown> =>
                  !!a && typeof a === 'object' && typeof (a as Record<string, unknown>).dataUrl === 'string'
              )
              .map((a: Record<string, unknown>) => ({
                id: typeof a.id === 'string' && a.id ? a.id : generateId('att'),
                type: a.type === 'drawing' ? 'drawing' : a.type === 'audio' ? 'audio' : 'image',
                dataUrl: String(a.dataUrl),
                name: typeof a.name === 'string' ? a.name : undefined,
                duration: typeof a.duration === 'number' ? a.duration : undefined,
              }))
          : [];

        const noteLabels = Array.isArray(item.labels)
          ? item.labels.filter((l: unknown): l is string => typeof l === 'string' && l.trim().length > 0)
          : [];

        return {
          id: typeof item.id === 'string' && item.id ? item.id : generateId('note'),
          title: typeof item.title === 'string' ? item.title : '',
          content: typeof item.content === 'string' ? item.content : '',
          isChecklist: Boolean(item.isChecklist),
          checklist,
          color: colorKey,
          pinned: Boolean(item.pinned),
          archived: Boolean(item.archived),
          trashed: Boolean(item.trashed),
          trashedAt: typeof item.trashedAt === 'number' ? item.trashedAt : undefined,
          labels: noteLabels,
          reminder: typeof item.reminder === 'string' ? item.reminder : undefined,
          attachments,
          locked: Boolean(item.locked),
          order: typeof item.order === 'number' ? item.order : idx,
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
          updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
        };
      });

    const sanitizedLabels =
      parsed && !Array.isArray(parsed) && Array.isArray(parsed.labels)
        ? Array.from(
            new Set([
              ...parsed.labels.filter((l: unknown): l is string => typeof l === 'string' && l.trim().length > 0),
              ...sanitizedNotes.flatMap((n) => n.labels),
            ])
          )
        : undefined;

    const sanitizedPin =
      parsed && !Array.isArray(parsed) && typeof parsed.pin === 'string' && /^\d{4}$/.test(parsed.pin)
        ? parsed.pin
        : undefined;

    return {
      notes: sanitizedNotes,
      labels: sanitizedLabels,
      pin: sanitizedPin,
    };
  } catch {
    return null;
  }
}

// --- Native APK & Web File Export Engine ---

export type ExportOutcome = 'shared' | 'saved-documents' | 'downloaded' | 'cancelled' | 'error';

async function exportFileCrossPlatform(options: {
  fileName: string;
  data: string;
  mimeType: string;
  isBase64?: boolean;
  shareTitle: string;
}): Promise<ExportOutcome> {
  const { fileName, data, mimeType, isBase64 = false, shareTitle } = options;

  if (Capacitor.isNativePlatform()) {
    try {
      // 1. Write to app Cache directory (always permitted by Capacitor FileProvider on Android)
      await Filesystem.writeFile({
        path: fileName,
        data,
        directory: Directory.Cache,
        encoding: isBase64 ? undefined : Encoding.UTF8,
      });

      // 2. Also attempt a persistent copy inside Documents/RayDNotes (best-effort)
      let savedInDocuments = false;
      try {
        await Filesystem.writeFile({
          path: `RayDNotes/${fileName}`,
          data,
          directory: Directory.Documents,
          encoding: isBase64 ? undefined : Encoding.UTF8,
          recursive: true,
        });
        savedInDocuments = true;
      } catch {
        // Scoped storage restriction on some Android builds — Cache + Share sheet still works!
      }

      // 3. Get native URI and open Android Share / Save dialog
      const { uri } = await Filesystem.getUri({
        directory: Directory.Cache,
        path: fileName,
      });

      try {
        await Share.share({
          title: shareTitle,
          url: uri,
          dialogTitle: shareTitle,
        });
        return 'shared';
      } catch (shareErr) {
        const msg = shareErr instanceof Error ? shareErr.message.toLowerCase() : '';
        if (msg.includes('cancel')) {
          return savedInDocuments ? 'saved-documents' : 'cancelled';
        }
        return savedInDocuments ? 'saved-documents' : 'error';
      }
    } catch {
      return 'error';
    }
  }

  // Standard Web browser download
  try {
    let blob: Blob;
    if (isBase64) {
      const binary = atob(data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      blob = new Blob([bytes], { type: mimeType });
    } else {
      blob = new Blob([data], { type: `${mimeType};charset=utf-8` });
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
    return 'downloaded';
  } catch {
    return 'error';
  }
}

export async function exportNoteAsMarkdown(note: Note): Promise<ExportOutcome> {
  const lines: string[] = [];
  if (note.title) {
    lines.push(`# ${note.title}`, '');
  }
  if (note.labels.length > 0) {
    lines.push(`Etichette: ${note.labels.join(', ')}`, '');
  }
  if (note.isChecklist) {
    note.checklist.forEach((item) => {
      lines.push(`- [${item.checked ? 'x' : ' '}] ${item.text}`);
    });
  } else if (note.content) {
    lines.push(note.content);
  }
  const safeName = (note.title || 'nota')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '');

  return exportFileCrossPlatform({
    fileName: `${safeName || 'nota'}.md`,
    data: lines.join('\n'),
    mimeType: 'text/markdown',
    shareTitle: `Esporta nota: ${note.title || 'Nota'}`,
  });
}

export async function exportAllAsJson(
  notes: Note[],
  labels: string[],
  pin?: string
): Promise<ExportOutcome> {
  const payload = {
    app: 'Ray D Notes',
    version: 1,
    exportedAt: new Date().toISOString(),
    labels,
    pin,
    notes,
  };
  return exportFileCrossPlatform({
    fileName: `ray-d-notes-backup-${new Date().toISOString().slice(0, 10)}.json`,
    data: JSON.stringify(payload, null, 2),
    mimeType: 'application/json',
    shareTitle: 'Salva backup database Ray D Notes (.json)',
  });
}

export async function exportAttachmentImage(attachment: NoteAttachment): Promise<ExportOutcome> {
  const match = attachment.dataUrl.match(
    /^data:((?:image|audio)\/[a-zA-Z0-9.+-]+)(?:;[^;,]+)*;base64,(.*)$/
  );
  if (!match) return 'error';
  const mimeType = match[1];
  const base64Data = match[2];
  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
      ? 'webp'
      : mimeType.includes('gif')
        ? 'gif'
        : mimeType.includes('svg')
          ? 'svg'
          : mimeType.includes('mp4')
            ? 'm4a'
            : mimeType.includes('ogg')
              ? 'ogg'
              : mimeType.includes('mpeg')
                ? 'mp3'
                : mimeType.includes('wav')
                  ? 'wav'
                  : mimeType.includes('webm')
                    ? 'webm'
                    : 'jpg';
  const baseName = attachment.name
    ? attachment.name.replace(/\.[^.]+$/, '')
    : attachment.type === 'drawing'
      ? `disegno-${Date.now()}`
      : attachment.type === 'audio'
        ? `nota-vocale-${Date.now()}`
        : `immagine-${Date.now()}`;

  return exportFileCrossPlatform({
    fileName: `${baseName}.${ext}`,
    data: base64Data,
    mimeType,
    isBase64: true,
    shareTitle: attachment.type === 'audio' ? 'Salva registrazione vocale' : 'Salva immagine allegata',
  });
}

// --- Formatters & Image Compression ---

export function formatReminder(iso?: string): { text: string; isPast: boolean } | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  const isPast = date.getTime() < now.getTime();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    date.getDate() === tomorrow.getDate() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getFullYear() === tomorrow.getFullYear();

  const timeStr = date.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isToday) {
    return { text: `Oggi, ${timeStr}`, isPast };
  }
  if (isTomorrow) {
    return { text: `Domani, ${timeStr}`, isPast };
  }
  const dateStr = date.toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'short',
  });
  return { text: `${dateStr}, ${timeStr}`, isPast };
}

export function formatRelativeDate(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Adesso';
  if (mins < 60) return `${mins} min fa`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h fa`;
  const date = new Date(timestamp);
  return date.toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'short',
  });
}

function detectImageMimeType(bytes: Uint8Array, fallbackType: string): string {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 5) {
    const header = new TextDecoder().decode(bytes.slice(0, 64)).trimStart().toLowerCase();
    if (header.startsWith('<svg') || (header.startsWith('<?xml') && header.includes('<svg'))) {
      return 'image/svg+xml';
    }
  }
  if (fallbackType && fallbackType.startsWith('image/')) {
    return fallbackType;
  }
  return 'image/jpeg';
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Errore lettura file'));
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Contenuto file non valido'));
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Errore conversione immagine'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image/') && result.length > 32) {
        resolve(result);
      } else {
        reject(new Error('Formato immagine non valido'));
      }
    };
    reader.readAsDataURL(blob);
  });
}

function renderSourceToDataUrl(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  mimeType: string,
  maxDimension: number
): string | null {
  if (!srcWidth || !srcHeight || srcWidth <= 0 || srcHeight <= 0) {
    return null;
  }
  let width = srcWidth;
  let height = srcHeight;
  if (width > maxDimension || height > maxDimension) {
    if (width > height) {
      height = Math.max(1, Math.round((height * maxDimension) / width));
      width = maxDimension;
    } else {
      width = Math.max(1, Math.round((width * maxDimension) / height));
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const preserveAlpha =
    mimeType === 'image/png' || mimeType === 'image/webp' || mimeType === 'image/svg+xml';

  if (!preserveAlpha) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(source, 0, 0, width, height);

  const outputMime = preserveAlpha ? 'image/webp' : 'image/jpeg';
  let dataUrl = canvas.toDataURL(outputMime, 0.82);

  // Fallback to PNG if browser does not support WebP encoding
  if (preserveAlpha && !dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/png');
  }

  if (dataUrl.startsWith('data:image/') && dataUrl.includes(';base64,') && dataUrl.length > 64) {
    return dataUrl;
  }
  return null;
}

function decodeViaImageElement(blob: Blob, mimeType: string, maxDimension: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const encoded = renderSourceToDataUrl(img, w, h, mimeType, maxDimension);
        if (encoded) {
          resolve(encoded);
        } else {
          reject(new Error('Dimensioni immagine non valide'));
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Immagine non leggibile'));
    };
    img.src = objectUrl;
  });
}

export async function compressImageFile(file: File, maxDimension = 1200): Promise<string> {
  // Immediately snapshot bytes out of the native File handle (prevents Android WebView URI invalidation)
  const buffer = await readFileAsArrayBuffer(file);
  if (!buffer || buffer.byteLength === 0) {
    throw new Error('File immagine vuoto');
  }

  const bytes = new Uint8Array(buffer);
  const mimeType = detectImageMimeType(bytes, file.type);
  const typedBlob = new Blob([buffer], { type: mimeType });

  // Preserve small SVGs and animated GIFs directly when reasonable in size
  if (
    (mimeType === 'image/svg+xml' || mimeType === 'image/gif') &&
    buffer.byteLength <= 3 * 1024 * 1024
  ) {
    return blobToDataUrl(typedBlob);
  }

  // Tier 1: Hardware-friendly createImageBitmap (handles huge Android camera photos reliably)
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(typedBlob);
      const encoded = renderSourceToDataUrl(
        bitmap,
        bitmap.width,
        bitmap.height,
        mimeType,
        maxDimension
      );
      if (encoded) return encoded;
    } catch {
      // Fall through to Tier 2
    } finally {
      bitmap?.close();
    }
  }

  // Tier 2: ObjectURL + HTMLImageElement -> Canvas
  try {
    return await decodeViaImageElement(typedBlob, mimeType, maxDimension);
  } catch {
    // Fall through to Tier 3
  }

  // Tier 3: Raw typed DataURL fallback (up to 4MB)
  if (buffer.byteLength <= 4 * 1024 * 1024) {
    return blobToDataUrl(typedBlob);
  }

  throw new Error('Impossibile elaborare l’immagine selezionata');
}
