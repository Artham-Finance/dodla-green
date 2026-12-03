import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Card, Chips, ErrorBox, Loading, Muted, Screen, SumRow } from '@/components/ui';
import type { Books, FarmerRow } from '@/lib/books';
import { dayText, inr, mt } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

// Ledger: Farmers (each with its balance) and Own account (the account with
// Dodla, and own expenses by category) — web app supplier Ledger.
export default function Ledger() {
  const { t } = useI18n();
  const [seg, setSeg] = useState<'farmers' | 'own'>('farmers');
  return (
    <Screen>
      <Chips options={[{ value: 'farmers', label: t('Farmers') }, { value: 'own', label: t('Own account') }] as const} value={seg} onChange={setSeg} />
      {seg === 'farmers' ? <Farmers /> : <OwnAccount />}
    </Screen>
  );
}

function Farmers() {
  const c = usePalette();
  const { t } = useI18n();
  const { data, error } = useLoad<FarmerRow[]>('/farmers');
  const [q, setQ] = useState('');
  if (!data) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const s = q.trim().toLowerCase();
  const list = data.filter(f => !s || f.name.toLowerCase().includes(s) || f.code.toLowerCase().includes(s) || f.mobile.includes(s));
  return (
    <View style={{ gap: 10 }}>
      <TextInput value={q} onChangeText={setQ} placeholder={t('Search')} placeholderTextColor={c.muted} accessibilityLabel={t('Search')}
        style={{ borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 10, color: c.ink, backgroundColor: c.card, fontSize: 16 }} />
      {list.length === 0 ? <Muted>{t('No farmers yet.')}</Muted> : list.map(f => (
        <Pressable key={f.id} onPress={() => router.push(`/ledger/farmer/${f.id}`)} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{f.name}</Text>
            <Text style={{ color: c.muted }}>{f.code} · {f.mobile.slice(0, 5)} {f.mobile.slice(5)} · {f.village}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            {f.outstanding ? <><Text style={{ color: c.ink, fontWeight: '700' }}>{inr(f.outstanding)}</Text><Text style={{ color: c.muted, fontSize: 12 }}>{t('Outstanding')}</Text></>
              : f.payable ? <><Text style={{ color: c.amber, fontWeight: '700' }}>{inr(f.payable)}</Text><Text style={{ color: c.amber, fontSize: 12 }}>{t('Payable to farmer')}</Text></>
              : <Text style={{ color: c.muted }}>₹0</Text>}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

// Received from Dodla − Supplied to Dodla − Repaid to Dodla (± adjustments)
// = Outstanding to Dodla; negative reads "Dodla owes you" (30 Nov rule).
function OwnAccount() {
  const c = usePalette();
  const { t } = useI18n();
  const { data: b, error } = useLoad<Books>('/me/books');
  if (!b) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const a = b.account, received = a.funds + a.paid, owed = -a.net;
  const waitingInv = b.invoices.filter(i => i.status === 'Submitted' || i.status === 'Clarification needed');
  const waitingRep = b.repayments.filter(r => r.status === 'Submitted');
  const byCat = new Map<string, number>();
  for (const e of b.ownExpenses) if (e.status !== 'Rejected') byCat.set(e.category ?? e.categoryId, (byCat.get(e.category ?? e.categoryId) ?? 0) + e.amount);
  return (
    <View style={{ gap: 12 }}>
      <Card title={t('Account with Dodla')}>
        <SumRow k={t('Received from Dodla')} v={received} />
        <SumRow sign="−" k={t('Supplied to Dodla')} v={a.accepted} />
        <SumRow sign="−" k={t('Repaid to Dodla')} v={a.repd} />
        {a.adjCr ? <SumRow sign="−" k={t('Credit adjustments')} v={a.adjCr} /> : null}
        {a.adjDr ? <SumRow sign="+" k={t('Debit adjustments')} v={a.adjDr} /> : null}
        {owed >= 0
          ? <SumRow k={t('Outstanding to Dodla')} v={owed} strong />
          : <SumRow k={t('Dodla owes you')} v={-owed} strong tone={c.good} />}
        {waitingInv.length ? <Muted small>{t('Waiting')}: {waitingInv.length} · {inr(a.pendVal)} {t('Invoices')}</Muted> : null}
        {waitingRep.length ? <Muted small>{t('Waiting')}: {inr(a.repPendVal)} {t('Repay Dodla')}</Muted> : null}
      </Card>

      <Card title={t('Invoices')}>
        {b.invoices.length === 0 ? <Muted small>—</Muted> : b.invoices.map(i => (
          <Pressable key={i.id} onPress={() => router.push({ pathname: '/ledger/invoice', params: { id: String(i.id) } })} accessibilityRole="button"
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
            <View><Text style={{ color: c.ink, fontWeight: '600' }}>{i.invNo}</Text><Muted small>{dayText(i.date)} · {mt(i.kg)} · {t(i.status)}</Muted></View>
            <Text style={{ color: i.status === 'Clarification needed' ? c.amber : c.ink, fontWeight: '600' }}>{inr(i.status === 'Accepted' ? i.acceptedValue : i.total)} ›</Text>
          </Pressable>
        ))}
      </Card>

      <Card title={t('Funds received from Dodla')}>
        {b.funds.length === 0 ? <Muted small>{t('Nothing received from Dodla yet.')}</Muted> : b.funds.map(f => (
          <View key={f.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Muted small>{dayText(f.date)} · {f.kind === 'settlement' ? t('Settlement') : t('Funds')} · {f.utr}</Muted>
            <Text style={{ color: c.ink, fontWeight: '600' }}>{inr(f.amount)}</Text>
          </View>
        ))}
      </Card>

      <Card title={t('Own expenses')}>
        {byCat.size === 0 ? <Muted small>—</Muted> : [...byCat].map(([k, v]) => <SumRow key={k} k={t(k)} v={v} />)}
        {byCat.size ? <SumRow k={t('Total')} v={b.fundsInHand.ownExpenses} strong /> : null}
      </Card>
    </View>
  );
}
