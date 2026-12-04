// Register as a master supplier (prototype supRegForm). The server creates the
// supplier as "waiting for approval" and signs them in; the picked documents
// are uploaded next.
import { router } from 'expo-router';
import { View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { SupplierForm, toBody, type PickedDocs, type SupplierFormValues } from '@/components/supplier-form';
import { Back, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api, upload } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { DocType, SupplierDetail } from '@/lib/types';

export default function Register() {
  const { adopt } = useSession();
  const { t } = useI18n();

  async function submit(v: SupplierFormValues, docs: PickedDocs) {
    const r = await api<{ token: string; supplier: SupplierDetail }>('/suppliers/register', { body: { ...toBody(v), device: 'phone' } });
    // A document that fails to upload is not fatal: Home lists the missing
    // ones and lets the supplier add them again.
    for (const [type, uri] of Object.entries(docs) as [DocType, string][]) {
      await upload(`/suppliers/${r.supplier.id}/documents?type=${encodeURIComponent(type)}`, uri, r.token).catch(() => {});
    }
    await adopt(r.token);
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader lang />
      <Screen gap={14}>
        <Back onPress={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))} />
        <T display w={700} size={24} role="header">{t('Register as a master supplier')}</T>
        <T size={15} color={C.muted}>{t('Dodla checks your details and documents. You can start recording farmers and supplies once you are approved.')}</T>
        <SupplierForm submitLabel={t('Submit for approval')} onSubmit={submit} />
      </Screen>
    </View>
  );
}
