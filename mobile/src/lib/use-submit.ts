import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useSession } from '@/ctx';
import { api, upload } from '@/lib/api';
import { errText, useI18n } from '@/lib/i18n';

type Msg = { code: string; params?: Record<string, string> } | string | undefined;

// Sends a form, shows the server's confirmation in the user's language,
// optionally attaches a photo to the new record, then goes back.
export function useSubmit() {
  const { token } = useSession();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit<T extends { id?: number; message?: Msg }>(path: string, body: object, opts: { method?: string; attach?: { type: string; uri: string | null }; done?: (r: T) => string | void } = {}) {
    setBusy(true); setError('');
    try {
      const r = await api<T>(path, { method: opts.method, body, token });
      if (opts.attach?.uri && r.id) await upload(`/attachments/${opts.attach.type}/${r.id}`, opts.attach.uri, token!).catch(() => Alert.alert(t('Saved'), t('The photo could not be uploaded. Add it again from the record.')));
      const extra = opts.done?.(r);
      const m = r.message;
      const text = typeof m === 'string' ? m : m ? t(m.code, m.params) : '';
      if (text || extra) Alert.alert(text || t('Saved'), extra || undefined);
      router.back();
      return r;
    } catch (e) {
      setError(errText(e, t));
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { submit, busy, error, setError };
}
