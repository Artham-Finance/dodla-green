import { Alert, Platform } from 'react-native';

// A message box on every platform. React Native's Alert does nothing in a
// browser, so the website uses the browser's own dialog.
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') globalThis.alert?.(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}
