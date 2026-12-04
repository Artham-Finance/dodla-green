// Ledger (prototype sAccount): Farmer | Own account. Farmer is the farmer
// register (FM code · mobile · name); Own account is the account with Dodla
// written as a sum, then own expenses by category. Reference: s06, s07, s07b.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { IconBtn } from '@/components/sup/parts';
import { Btn, Card, Chev, ErrorBox, ListCard, Loading, PageHead, Screen, Seg, StmtRow, T } from '@/components/ui';
import { C, fontFor } from '@/constants/theme';
import { useSession } from '@/ctx';
import type { Books, FarmerRow } from '@/lib/books';
import { inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

type SegV = 'farmer' | 'own';
let lastSeg: SegV = 'farmer'; // the prototype keeps the chosen sub-tab while the app is open

export default function Ledger() {
  const { t } = useI18n();
  const [seg, setSegState] = useState<SegV>(lastSeg);
  const setSeg = (v: SegV) => { lastSeg = v; setSegState(v); };
  const sup = useLoad<SupplierDetail>('/me/supplier');
  return (
    <Screen>
      <SuspendNote />
      <PageHead title={t('Ledger')} sub={sup.data ? sup.data.tradeName || sup.data.name : ' '} />
      <Seg options={[{ value: 'farmer', label: t('Farmer') }, { value: 'own', label: t('Own account') }] as const} value={seg} onChange={setSeg} />
      {seg === 'farmer' ? <Farmers /> : <OwnAccount />}
    </Screen>
  );
}

// ── Farmer: the register, sorted by FM code ──
function Farmers() {
  const { t, lang } = useI18n();
  const { data, error } = useLoad<FarmerRow[]>('/farmers');
  const [q, setQ] = useState('');
  const k = q.trim().toLowerCase();
  const list = (data ?? []).filter(f => !k || `${f.name} ${f.village} ${f.code}`.toLowerCase().includes(k) || (/\d/.test(k) && f.mobile.includes(k.replace(/\D/g, ''))))
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
  return (
    <>
      <TextInput value={q} onChangeText={setQ} placeholder={t('Search name, village, code or mobile')} placeholderTextColor={C.muted}
        accessibilityLabel={t('Search farmers')} autoCorrect={false} style={[st.search, { fontFamily: fontFor(400, { tamil: lang === 'ta' }) }]} />
      {!data ? (error ? <ErrorBox>{error}</ErrorBox> : <Loading />) : list.length ? (
        <ListCard style={{ paddingVertical: 2 }}>
          {list.map((f, i) => (
            <Pressable key={f.id} onPress={() => router.push(`/ledger/farmer/${f.id}`)} accessibilityRole="button" accessibilityLabel={`${f.name} ${f.code}`}
              style={({ pressed }) => [st.reg, i === 0 && { borderTopWidth: 0 }, pressed && { backgroundColor: C.sunk }]}>
              <T mono size={13.5} color={C.muted} lines={1} style={{ width: 68 }}>{f.code}</T>
              <T mono size={13.5} color={C.muted} lines={1} style={{ width: 82 }}>{f.mobile.length === 10 ? `${f.mobile.slice(0, 5)} ${f.mobile.slice(5)}` : f.mobile}</T>
              <T w={700} size={15.5} lines={1} style={{ flex: 1, minWidth: 0 }}>{f.name}{f.active ? '' : <T size={15} color={C.muted}> · {t('Inactive')}</T>}</T>
              <Chev size={16} />
            </Pressable>
          ))}
        </ListCard>
      ) : <T color={C.muted} center style={{ paddingVertical: 22 }}>{k ? t('No farmer matches.') : t('No farmers yet. Register your first farmer.')}</T>}
    </>
  );
}

// ── Own account: Received − Supplied − Repaid = Outstanding to Dodla ──
function OwnAccount() {
  const { t } = useI18n();
  const { me } = useSession();
  const { data: b, error } = useLoad<Books>('/me/books');
  const { data: m } = useLoad<Masters>('/masters');
  if (!b) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const a = b.account, owed = -a.net, active = me?.status === 'Active';
  const list = (k: string, cat?: string) => () => router.push({ pathname: '/ledger/own-list', params: cat !== undefined ? { k, cat } : { k } });
  // one line per category: every active category, and any old one with entries
  const own = b.ownExpenses.filter(e => e.status !== 'Rejected');
  const cats = (m?.supplierCategories ?? []).map(c => ({ id: c.id, en: c.en, active: c.active }));
  for (const e of own) if (!cats.some(c => c.id === e.categoryId)) cats.push({ id: e.categoryId, en: e.category ?? e.categoryId, active: false });
  const rows = cats.map(c => ({ c, v: own.filter(e => e.categoryId === c.id).reduce((x, e) => x + e.amount, 0) })).filter(x => x.v || x.c.active);
  const tot = rows.reduce((x, r) => x + r.v, 0);
  return (
    <>
      <Card title={t('Account with Dodla')}>
        <View>
          <StmtRow first label={t('Received from Dodla')} value={inr(a.funds + a.paid)} onPress={list('recv')} />
          <StmtRow op="−" label={t('Supplied to Dodla')} value={inr(a.accepted)} onPress={list('supd')} />
          <StmtRow op="−" label={t('Repaid to Dodla')} value={inr(a.repd)} onPress={list('repd')} />
          {a.adjCr || a.adjDr ? <StmtRow op="−" label={t('Adjustments (credit − debit)')} value={inr(a.adjCr - a.adjDr)} /> : null}
          {owed >= 1 ? <StmtRow op="=" eq label={t('Outstanding to Dodla')} value={inr(owed)} />
            : owed <= -1 ? <StmtRow op="=" eq amber label={t('Dodla owes you')} value={inr(-owed)} />
            : <StmtRow op="=" eq label={t('Settled')} value={inr(0)} />}
        </View>
        {a.pendN || a.repPendN ? (
          <View style={{ marginTop: 8 }}>
            {a.pendN ? <T size={14} color={C.muted}>{t('Invoices waiting for acceptance: {n} ({a})', { n: a.pendN, a: inr(a.pendVal) })}</T> : null}
            {a.repPendN ? <T size={14} color={C.muted}>{t('Repayments waiting for approval: {n} ({a})', { n: a.repPendN, a: inr(a.repPendVal) })}</T> : null}
          </View>
        ) : null}
      </Card>
      {active && owed >= 1 ? <Btn label={t('Repay Dodla')} onPress={() => router.push('/ledger/repay-dodla')} /> : null}

      <Card title={t('Own expenses')}>
        <View>
          {rows.map((r, i) => <StmtRow key={r.c.id} first={i === 0} op={i ? '+' : ''} label={t(r.c.en)} value={inr(r.v)} onPress={list('ownx', r.c.id)} />)}
          <StmtRow op="=" eq first={!rows.length} label={t('Total own expenses')} value={inr(tot)} onPress={list('ownx', '')} />
        </View>
        <T size={14} color={C.muted} style={{ marginTop: 8 }}>{t('Your own costs. Kept apart from the account with Dodla.')}</T>
      </Card>
      {active ? <IconBtn block icon="plus" label={t('Add own expense')} onPress={() => router.push('/ledger/own-expense')} /> : null}
    </>
  );
}

const st = StyleSheet.create({
  search: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, fontSize: 15, color: C.ink, width: '100%' },
  reg: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderTopWidth: 1, borderColor: C.line },
});
