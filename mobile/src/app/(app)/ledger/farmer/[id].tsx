import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Btn, Card, ErrorBox, KV, Loading, Muted, Screen, SumRow } from '@/components/ui';
import { useSession } from '@/ctx';
import type { Edit, FarmerPage } from '@/lib/books';
import { dayText, inr, mt } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

// A farmer's page (web app opStmt, 30 Nov): the statement written as a sum,
// then every entry; advances and payments can be corrected with a reason.
export default function FarmerScreen() {
  const c = usePalette();
  const { t } = useI18n();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: d, error, loading, reload } = useLoad<FarmerPage>(`/farmers/${id}`);
  if (!d) return <Screen>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  const s = d.statement, f = d.farmer, active = me?.status === 'Active';
  const go = (pathname: '/ledger/pay' | '/ledger/buy' | '/ledger/repay') => router.push({ pathname, params: { fid: String(f.id) } });
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Stack.Screen options={{ title: f.name }} />
      <Muted>{f.code} · {f.mobile.slice(0, 5)} {f.mobile.slice(5)} · {f.village}, {f.city}</Muted>

      <Card title={t('Statement')}>
        <SumRow k={t('Advance given')} v={s.advanceGiven} />
        {s.repaid ? <SumRow sign="−" k={t('Repaid by farmer')} v={s.repaid} /> : null}
        <SumRow sign="−" k={t('Items supplied')} v={s.itemsSupplied} />
        {s.paidToFarmer ? <SumRow sign="+" k={t('Paid to farmer')} v={s.paidToFarmer} /> : null}
        {s.payable > 0 ? <SumRow k={t('Payable to farmer')} v={s.payable} strong tone={c.amber} /> : <SumRow k={t('Outstanding')} v={s.outstanding} strong />}
        {s.kgSupplied ? <Muted small>{t('Items supplied')}: {mt(s.kgSupplied)}</Muted> : null}
      </Card>

      {active ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn small label={t('Pay farmer')} onPress={() => go('/ledger/pay')} /></View>
          <View style={{ flex: 1 }}><Btn small kind="ghost" label={t('Buy from farmer')} onPress={() => go('/ledger/buy')} /></View>
          {s.outstanding > 0 ? <View style={{ flex: 1 }}><Btn small kind="ghost" label={t('Repayment')} onPress={() => go('/ledger/repay')} /></View> : null}
        </View>
      ) : null}

      <Entries title={t('Advance given')} rows={d.advances.map(a => ({ id: a.id, date: a.date, amount: a.amount, sub: [t(a.mode), a.purpose && t(a.purpose)].filter(Boolean).join(' · '), edits: a.edits, mode: a.mode, kind: 'advance' as const }))} canEdit={active} />
      <Entries title={t('Paid to farmer')} rows={d.payments.map(a => ({ id: a.id, date: a.date, amount: a.amount, sub: t(a.mode), edits: a.edits, mode: a.mode, kind: 'payment' as const }))} canEdit={active} />
      <Card title={t('Items supplied')}>
        {d.purchases.length === 0 ? <Muted small>—</Muted> : d.purchases.map(p => (
          <Pressable key={p.id} disabled={!active} accessibilityRole="button" onPress={() => router.push({ pathname: '/ledger/buy', params: { fid: String(f.id), edit: String(p.id) } })}
            style={{ paddingVertical: 6, gap: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: c.ink, fontWeight: '600' }}>{dayText(p.date)} · {mt(p.kg)}</Text>
              <Text style={{ color: c.ink, fontWeight: '700' }}>{inr(p.value)}{active ? ' ›' : ''}</Text>
            </View>
            <Muted small>{p.lines.map(l => `${t(l.material ?? '')} ${l.qty} ${l.unit}`).join(' · ')}{p.editedBy ? ` · ${t('Edited')}` : ''}</Muted>
          </Pressable>
        ))}
      </Card>
      {d.repayments.length ? (
        <Card title={t('Repaid by farmer')}>
          {d.repayments.map(r => <KV key={r.id} k={`${dayText(r.date)} · ${t(r.mode)}`} v={inr(r.amount)} />)}
        </Card>
      ) : null}
    </Screen>
  );
}

function Entries({ title, rows, canEdit }: { title: string; canEdit: boolean; rows: { id: number; date: string; amount: number; sub: string; mode: string; edits: Edit[]; kind: 'advance' | 'payment' }[] }) {
  const c = usePalette();
  const { t } = useI18n();
  if (!rows.length) return null;
  return (
    <Card title={title}>
      {rows.map(r => (
        <View key={r.id} style={{ gap: 3, paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: c.ink, fontWeight: '600' }}>{dayText(r.date)} · {r.sub}</Text>
            <Text style={{ color: c.ink, fontWeight: '700' }}>{inr(r.amount)}</Text>
          </View>
          {r.edits.map((e, i) => <Muted key={i} small>✎ {inr(e.fromAmount)} → {inr(e.toAmount)} · {e.note} · {e.by}</Muted>)}
          {canEdit ? (
            <Pressable onPress={() => router.push({ pathname: '/ledger/edit-entry', params: { kind: r.kind, id: String(r.id), amount: String(r.amount), date: r.date, mode: r.mode } })} accessibilityRole="button">
              <Text style={{ color: c.accent, fontWeight: '600' }}>{r.kind === 'advance' ? t('Edit advance') : t('Edit payment')} ›</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </Card>
  );
}
