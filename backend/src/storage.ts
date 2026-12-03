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
