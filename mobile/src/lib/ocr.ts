// Reads the text of a photographed document on the phone: Google ML Kit
// (Android) / Apple Vision (iOS) through expo-text-extractor, on the device.
// The module is not in Expo Go: there the import fails and nothing is read,
// so the form shows "Could not read the document clearly…" and keeps the photo.
// The website uses lib/ocr.web.ts instead.
export async function readText(uri: string, onProgress?: (pct: number) => void): Promise<string> {
  void onProgress; // ML Kit / Vision report no progress
  try {
    const m = await import('expo-text-extractor');
    if (!m.isSupported) return '';
    return (await m.extractTextFromImage(uri)).join('\n');
  } catch {
    return '';
  }
}
