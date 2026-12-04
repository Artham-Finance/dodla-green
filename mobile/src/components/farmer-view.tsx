// A farmer's page (prototype sFarmer, 28 Nov sample; reference s09, s09b,
// s10): name and code, a KYC link that shows the farmer's details, the
// Statement written as a sum (each line opens its date-wise list), and the
// Pay farmer / Record purchase buttons. Shared with Dodla staff, read only.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { DocViewer, useAttachments } from '@/components/sup/doc-view';
import { IconBtn, KvGrid } from '@/components/sup/parts';
import { EntrySheet, PurchaseSheet, type Entry, type EntryKind, type Purchase } from '@/components/sup/sheets';
import { Back, Btn, Card, ErrorBox, Loading, PageHead, Screen, Sheet, StmtRow, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import type { FarmerPage } from '@/lib/books';
import { fdShort, fdY, inr } from '@/lib/format';
import { api } from '@/lib/api';
import { errText, useI18n } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

export type ListKind = 'adv' | 'rep' | 'sup' | 'pay';
export const FLIST: Record<ListKind, string> = { adv: 'Advance given', rep: 'Repaid by farmer', sup: 'Items supplied', pay: 'Paid to farmer' };

export function FarmerView({ id, canEdit }: { id: string; canEdit: boolean }) {
  const { t, lang } = useI18n();
  const { me, token } = useSession();
  const { data: d, error, loading, reload } = useLoad<FarmerPage>(`/farmers/${id}`);
  const [kyc, setKyc] = useState(false);
  const [sheetList, setSheetList] = useState<ListKind | null>(null); // staff: lists open in a sheet
  const docs = useAttachments('farmer', d ? d.farmer.id : null);
  const [doc, setDoc] = useState(-1);
  if (!d) return <Screen>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  const s = d.statement, f = d.farmer as FarmerPage['farmer'] & { joinedAt?: string }, live = canEdit && f.active;
  const supplier = me?.kind === 'supplier';
  const open = (k: ListKind) => () => (supplier ? router.push({ pathname: '/ledger/farmer-list', params: { id: String(f.id), k } }) : setSheetList(k));
  const go = (pathname: '/ledger/pay' | '/ledger/buy' | '/ledger/repay') => router.push({ pathname, params: { fid: String(f.id) } });
  const bank = f.bank.name || f.bank.acctLast4
    ? <View><T w={700} size={16}>{f.bank.name || '—'}</T><T mono size={14}>{f.bank.acctLast4 ? `••••${f.bank.acctLast4}` : ''}{f.bank.ifsc ? ` · ${f.bank.ifsc}` : ''}</T></View> : '—';
  const d0 = docs[doc];
  // Mark inactive / Reactivate (web app fActive): past records stay; an inactive farmer drops out of the pickers
  async function toggle() {
    try {
      const r = await api<{ message: { code: string; params: Record<string, string> } }>(`/farmers/${f.id}/active`, { body: { active: !f.active }, token });
      notify(t(r.message.code, r.message.params));
      reload();
    } catch (e) { notify(errText(e, t)); }
  }
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <SuspendNote />
      <Back onPress={() => router.back()} />
      <PageHead title={f.name} sub={`${f.code}${f.village ? ' · ' + f.village : ''}${f.active ? '' : ' · ' + t('Inactive')}`}
        right={(
          <Pressable onPress={() => setKyc(k => !k)} accessibilityRole="button" accessibilityState={{ expanded: kyc }} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingVertical: 4 }}>
            <T w={700} size={15} color={C.accent}>{kyc ? t('Hide KYC') : 'KYC'}</T>
            <T w={700} color={C.muted} style={{ marginLeft: 8 }}>›</T>
          </Pressable>
        )} />

      <Card title={t('Statement')}>
        <View>
          <StmtRow first label={t('Advance given')} value={inr(s.advanceGiven)} onPress={open('adv')} />
          <StmtRow op="−" label={t('Repaid by farmer')} value={inr(s.repaid)} onPress={open('rep')} />
          <StmtRow op="−" label={t('Items supplied')} value={inr(s.itemsSupplied)} onPress={open('sup')} />
          {s.paidToFarmer ? <StmtRow op="+" label={t('Paid to farmer')} value={inr(s.paidToFarmer)} onPress={open('pay')} /> : null}
          {s.payable > 0 ? <StmtRow op="=" eq amber label={t('Payable to farmer')} value={inr(s.payable)} /> : <StmtRow op="=" eq label={t('Outstanding')} value={inr(s.outstanding)} />}
        </View>
      </Card>

      {live ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn small label={t('Pay farmer')} onPress={() => go('/ledger/pay')} />
          <Btn small kind="plain" label={t('Record purchase')} onPress={() => go('/ledger/buy')} />
          {s.outstanding > 0 ? <Btn small kind="plain" label={t('Repayment')} onPress={() => go('/ledger/repay')} /> : null}
        </View>
      ) : null}

      {kyc ? (
        <Card title={t('Farmer details')}>
          <KvGrid rows={[
            [t('Mobile'), f.mobile.length === 10 ? `${f.mobile.slice(0, 5)} ${f.mobile.slice(5)}` : f.mobile],
            f.village ? [t('Village'), f.village] : null,
            [t('City'), [f.city, t(f.state || '')].filter(Boolean).join(', ') || '—'],
            [t('Bank'), bank],
            f.joinedAt ? [t('Registered'), fdShort(f.joinedAt.slice(0, 10), lang)] : null,
          ]} />
          {docs.length || canEdit ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {docs.map((x, i) => <IconBtn key={x.id} icon="doc" label={t('Passbook copy')} onPress={() => setDoc(i)} />)}
              {canEdit ? <IconBtn tone={f.active ? 'bad' : undefined} label={f.active ? t('Mark inactive') : t('Reactivate')} onPress={toggle} /> : null}
            </View>
          ) : null}
        </Card>
      ) : null}
      {d0 ? <DocViewer path={`/files/${d0.id}`} mime={d0.mime} title={t('Passbook copy')} onClose={() => setDoc(-1)} /> : null}

      {!supplier ? (
        <Sheet visible={!!sheetList} onClose={() => setSheetList(null)} title={sheetList ? t(FLIST[sheetList]) : ''} sub={`${f.name} · ${f.code}`}>
          {sheetList ? <FarmerListTable d={d} k={sheetList} canEdit={false} /> : null}
        </Sheet>
      ) : null}
    </Screen>
  );
}

// One statement line of a farmer, date-wise, newest first (prototype sFlist);
// a row opens its sheet.
export function FarmerListTable({ d, k, canEdit }: { d: FarmerPage; k: ListKind; canEdit: boolean }) {
  const { t, lang } = useI18n();
  const [entry, setEntry] = useState<Entry | null>(null), [pur, setPur] = useState<Purchase | null>(null);
  const f = d.farmer;
  type R = { id: number; date: string; v: number; open: () => void };
  const L: R[] = k === 'sup' ? d.purchases.map(p => ({ id: p.id, date: p.date, v: p.value, open: () => setPur(p) }))
    : (k === 'adv' ? d.advances : k === 'pay' ? d.payments : d.repayments).map((x: Entry) => ({ id: x.id, date: x.date, v: x.amount, open: () => setEntry(x) }));
  const ek: EntryKind = k === 'sup' ? 'adv' : k;
  if (!L.length) return <T color={C.muted} center style={{ paddingVertical: 22 }}>{t('No entries yet.')}</T>;
  return (
    <>
      <Table cols={[{ label: t('Date') }, { label: t('Value'), right: true }]}
        rows={L.map(r => ({ key: String(r.id), cells: [<T key="d" size={14.5} color={C.muted}>{fdY(r.date, lang)}</T>, inr(r.v)], onPress: r.open }))}
        total={[t('Total'), inr(L.reduce((a, r) => a + r.v, 0))]} />
      <EntrySheet kind={ek} x={entry} farmer={f.name} farmerId={f.id} canEdit={canEdit} onClose={() => setEntry(null)} />
      <PurchaseSheet p={pur} farmer={f.name} farmerId={f.id} canEdit={canEdit} onClose={() => setPur(null)} />
    </>
  );
}
