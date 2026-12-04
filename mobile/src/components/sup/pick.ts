import * as ImagePicker from 'expo-image-picker';
import { notify } from '@/lib/notify';

// Take a photo of a document, or choose one from the gallery. Returns the
// local file URI; the caller uploads it.
export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      notify('Camera not allowed', 'Allow Dodla Green to use the camera in your phone’s Settings, or choose a photo from the gallery.');
      return null;
    }
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
  const r = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled || !r.assets?.[0] ? null : r.assets[0].uri;
}
