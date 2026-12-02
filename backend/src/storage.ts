// Uploaded documents are kept on disk outside the code directory (on the
// prod box: /var/lib/dodla/uploads), so a deploy never touches them. The
// database stores only a random file name; the original name is metadata.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? './uploads');

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf',
};

export function newStoredName(mime: string) {
  return `${crypto.randomUUID()}.${ALLOWED_MIME[mime]}`;
}

export function storedPath(name: string) {
  // names come from newStoredName (uuid.ext); refuse anything else outright
  if (!/^[0-9a-f-]{36}\.[a-z]{3,4}$/.test(name)) throw new Error('bad stored name');
  return path.join(UPLOAD_DIR, name);
}

export async function saveFile(name: string, data: Buffer) {
  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.promises.writeFile(storedPath(name), data, { flag: 'wx', mode: 0o640 });
}

// Magic bytes, so a renamed file is not accepted as an image or a PDF.
export function sniff(buf: Buffer): string | null {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp' && /^(heic|heix|mif1|msf1|heis|hevc)$/.test(buf.subarray(8, 12).toString('latin1'))) return 'image/heic';
  return null;
}

