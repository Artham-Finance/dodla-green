// The website reads a document the way the web app does: tesseract.js, loaded
// from the CDN only when the first document is scanned (src/b_ui.js ocrText).
// Small photos are enlarged first; tiny print is the usual cause of misreads.
type Tess = { recognize(img: string, lang: string, o: { logger: (m: { status: string; progress: number }) => void }): Promise<{ data?: { text?: string } }> };
const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js';

const loadScript = (src: string) => new Promise<void>((res, rej) => {
  const s = document.createElement('script');
  s.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('load'));
  document.head.appendChild(s);
});

async function prepForOcr(src: string): Promise<string> {
  const img = new Image(); img.src = src; await img.decode();
  const m = Math.max(img.width, img.height), sc = m < 1800 ? Math.min(3, 1800 / m) : 1;
  if (sc === 1) return src;
  const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

export async function readText(uri: string, onProgress?: (pct: number) => void): Promise<string> {
  try {
    const w = window as unknown as { Tesseract?: Tess };
    if (!w.Tesseract) await loadScript(TESSERACT);
    const input = await prepForOcr(uri).catch(() => uri);
    const r = await w.Tesseract!.recognize(input, 'eng', { logger: m => { if (m.status === 'recognizing text') onProgress?.(Math.round(m.progress * 100)); } });
    return r?.data?.text || '';
  } catch {
    return '';
  }
}
