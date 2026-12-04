// My profile (prototype sProfile; reference s03): opened by tapping the name
// and code on Home. Details, app language, KYC documents, approval history.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { LangSwitch } from '@/components/app-header';
import { DocViewer } from '@/components/sup/doc-view';
import { IconBtn, KvGrid, Timeline } from '@/components/sup/parts';
import { Back, Card, ErrorBox, Loading, PageHead, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { fdTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { mobileText, type SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

const DOC_SHORT: Record<string, string> = { 'Cancelled cheque or ID proof': 'Cancelled cheque' };

export default function Profile() {
  const { t, lang } = useI18n();
  const { data: s, error, reload, loading } = useLoad<SupplierDetail>('/me/supplier');
  const [doc, setDoc] = useState<NonNullable<SupplierDetail['documents']>[number] | null>(null);
  if (!s) return <Screen><Back onPress={() => router.back()} />{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  const two = (a: string, b: string, mono?: boolean) => (
    <View><T w={700} size={16}>{a}</T>{b ? <T w={mono ? 400 : 700} mono={mono} size={mono ? 14 : 16}>{b}</T> : null}</View>
  );
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <SuspendNote />
      <Back onPress={() => router.back()} />
      <PageHead title={t('My profile')} sub={`${s.tradeName || s.name} · ${s.code}`} />
      <Card>
        <KvGrid rows={[
          [t('Supplier'), s.name],
          [t('Trade name'), s.tradeName || s.name],
          [t('Code'), s.code],
          [t('Contact'), two(s.contact || '—', mobileText(s.mobile))],
          [t('Address'), [s.address, s.district].filter(Boolean).join(', ') || '—'],
          [t('State'), s.state ? t(s.state) : '—'],
          ['GSTIN', s.gstin || '—', 'mono'],
          ['PAN', s.pan || '—', 'mono'],
          [t('Bank'), two(s.bank.name || '—', [s.bank.acctLast4 ? `••••${s.bank.acctLast4}` : '', s.bank.ifsc || ''].filter(Boolean).join(' · '), true)],
        ]} />
      </Card>
      <Card title={t('App language')}>
        <View style={{ backgroundColor: C.sunk, borderRadius: 10 }}><View style={{ alignSelf: 'flex-start' }}><LangSwitch /></View></View>
      </Card>
      <Card title={t('KYC documents')}>
        {s.documents?.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {s.documents.map(d => <IconBtn key={d.id} icon="doc" label={t(DOC_SHORT[d.type] ?? d.type)} onPress={() => setDoc(d)} />)}
          </View>
        ) : <T size={13} color={C.muted}>{t('None uploaded')}</T>}
      </Card>
      <Card title={t('Approval history')}>
        <Timeline items={s.history.map(h => ({ title: t(h.status), by: h.by, note: h.note ? t(h.note) : null, at: fdTime(h.at, lang) }))} />
      </Card>
      {doc ? <DocViewer path={`/documents/${doc.id}`} mime={doc.mime} title={t(doc.type)} onClose={() => setDoc(null)} /> : null}
    </Screen>
  );
}
