// What a master supplier sees when not Active (web app supApp / sPending):
// - Suspended: the amber note at the top of every screen;
// - Waiting for approval or not approved: one screen with the logo, the
//   three steps and "Your details", no tabs (PendingView, for Home).
import { StyleSheet, View } from 'react-native';

import { LoginHero } from '@/components/sup/hero';
import { KvGrid } from '@/components/sup/parts';
import { Card, Icon, Note, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { fdTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export function SuspendNote() {
  const { me } = useSession();
  const { t } = useI18n();
  const { data: s } = useLoad<SupplierDetail>(me?.status === 'Suspended' ? '/me/supplier' : null);
  if (me?.status !== 'Suspended') return null;
  const why = s?.history.filter(h => h.status === 'Suspended').at(-1)?.note ?? '';
  return <Note title={t('Your account is suspended by Dodla.')}>{`${why} ${t('You can view your records, but you cannot add new ones until Dodla reactivates you.')}`.trim()}</Note>;
}

export function PendingView({ s }: { s: SupplierDetail }) {
  const { t, lang } = useI18n();
  const rej = s.status === 'Rejected', last = s.history.at(-1), first = s.history[0];
  const step = (n: string, state: 'done' | 'cur' | '', title: string, sub?: string, line = true) => (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ alignItems: 'center' }}>
        <View style={[st.dot, state === 'done' && { backgroundColor: C.accent, borderColor: C.accent }, state === 'cur' && { borderColor: C.accent }]}>
          {state === 'done' ? <Icon name="check" size={14} color="#fff" stroke={3} /> : <T w={700} size={13} color={state === 'cur' ? C.accent : C.muted}>{n}</T>}
        </View>
        {line ? <View style={[st.line, state === 'done' && { backgroundColor: C.accent }]} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: line ? 14 : 0 }}>
        <T w={700} size={15.5}>{title}</T>
        {sub ? <T size={13.5} color={C.muted}>{sub}</T> : null}
      </View>
    </View>
  );
  return (
    <>
      <LoginHero logo={76} />
      <T display w={700} size={24} center role="header">{rej ? t('Registration not approved') : t('Waiting for Dodla’s approval')}</T>
      {rej ? <Note title={t('Reason from Dodla:')}>{`${last?.note ?? ''}\n${t('Please contact Dodla procurement to register again.')}`}</Note>
        : <T size={15} color={C.muted} center>{t('Dodla is checking your details and documents. You can record farmers and supplies once you are approved.')}</T>}
      <Card>
        {step('1', 'done', t('Registration submitted'), first ? fdTime(first.at, lang) : undefined)}
        {step('2', rej ? 'done' : 'cur', t('Dodla reviews GSTIN, PAN, bank and KYC'), rej && last ? fdTime(last.at, lang) : t('Usually 1 to 2 working days'))}
        {step('3', '', rej ? t('Not approved') : t('Approved: start adding farmers'), undefined, false)}
      </Card>
      <Card title={t('Your details')}>
        <KvGrid rows={[
          [t('Supplier'), s.name], [t('Trade name'), s.tradeName || s.name],
          [t('Contact'), `${s.contact ?? ''} · ${s.mobile}`], ['GSTIN', s.gstin || '—'], ['PAN', s.pan || '—'],
          [t('Bank'), `${s.bank.name || '—'} ${s.bank.acctLast4 ? '••••' + s.bank.acctLast4 : ''}`.trim()],
        ]} />
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  line: { width: 2, flex: 1, backgroundColor: C.line, marginTop: 2 },
});
