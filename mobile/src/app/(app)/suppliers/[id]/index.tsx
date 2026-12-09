// One master supplier on a phone (the prototype's mSupPage; reference shots
// d10 Ledger, d12 Supply): name, "MS-101 · Active", KYC ›, and two tabs:
// use of Dodla funds, and purchases from farmers (9 Dec 2026).
// A new or rejected registration opens straight on its KYC page (supOpen).
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { MoneyForm, type FormKind } from '@/components/staff/forms';
import { goBack, inr, inrL, MCard, mmy, monthOf, qty } from '@/components/staff/kit';
import type { PurchaseRow } from '@/components/staff/purchases';
import { lastMonths } from '@/components/staff/supply';
import { Back, Btn, ErrorBox, LinkArrow, Loading, PageHead, Screen, Seg, Select, Stmt, StmtRow, T, Table, Tile, Tiles } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import type { Books } from '@/lib/books';
import { can } from '@/lib/perm';
import type { Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function SupplierPage() {
  const { id, form: f0 } = useLocalSearchParams<{ id: string; form?: string }>();
  const { data: s, error, loading, reload } = useLoad<SupplierDetail>(`/suppliers/${id}`);
  const [tab, setTab] = useState<'fund' | 'supply'>('fund');
  // the forms open as sheets over this page (?form=advance from older links)
  const [form, setForm] = useState<FormKind | null>(f0 === 'advance' ? f0 : null);
  const [ver, setVer] = useState(0);
  if (!s) return <Screen>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  if (s.status === 'Pending' || s.status === 'Rejected') return <Redirect href={`/suppliers/${s.id}/kyc`} />;
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Back onPress={() => goBack('/reports')} />
      <PageHead title={s.name} sub={`${s.code} · ${s.status}`} right={<LinkArrow label="KYC" onPress={() => router.push(`/suppliers/${s.id}/kyc`)} />} />
      <Seg options={[{ value: 'fund', label: 'Ledger' }, { value: 'supply', label: 'Supply' }] as const} value={tab} onChange={setTab} />
      {tab === 'fund' ? <LedgerTab key={ver} s={s} onForm={setForm} /> : <SupplyTab key={ver} s={s} />}
      <MoneyForm kind={form} sid={s.id} onClose={() => setForm(null)} onSaved={() => { setVer(v => v + 1); reload(); }} />
    </Screen>
  );
}

// ── Ledger: Funds disbursed − Given to farmers + Repaid − Own expenses = Available.
//    Items supplied, repayments to Dodla, settlement and adjustments were
//    removed on 9 Dec 2026 (client). ──
function LedgerTab({ s, onForm }: { s: SupplierDetail; onForm: (k: FormKind) => void }) {
  const { me } = useSession();
  const { data: b, error } = useLoad<Books>(`/suppliers/${s.id}/books`);
  const { data: m } = useLoad<Masters>('/masters');
  if (!b) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const f = b.fundsInHand;
  const list = () => router.push({ pathname: '/suppliers/[id]/list', params: { id: String(s.id), k: 'recv' } });
  // own expenses by category, in the master list's order
  const byCat = new Map<string, { name: string; v: number }>();
  for (const e of b.ownExpenses) { const x = byCat.get(e.categoryId) ?? { name: e.category ?? e.categoryId, v: 0 }; x.v += e.amount; byCat.set(e.categoryId, x); }
  const order = m?.supplierCategories.map(c => c.id) ?? [];
  const own = [...byCat.entries()].filter(([, x]) => x.v).sort(([p], [q]) => (order.indexOf(p) + 1 || 999) - (order.indexOf(q) + 1 || 999)).map(([, x]) => x);
  return (
    <>
      <MCard title="Use of Dodla funds" style={{ paddingBottom: 8 }}>
        <Stmt>
          <StmtRow first label="Funds disbursed" value={inr(f.received)} onPress={list} />
          <StmtRow op="−" label="Given to farmers" value={inr(f.advancesGiven ?? f.givenToFarmers)} />
          {f.repaidByFarmers ? <StmtRow op="+" label="Repaid by farmers" value={inr(f.repaidByFarmers)} /> : null}
          <StmtRow op="−" label="Own expenses" value={inr(f.ownExpenses)} />
          <StmtRow op="=" eq amber={f.available < 0} label="Available balance" value={inr(f.available)} />
        </Stmt>
      </MCard>
      <MCard title="Farmers" style={{ paddingBottom: 8 }}>
        <Stmt>
          <StmtRow first label="Active farmers" value={String(b.farmers.count)} />
          <StmtRow label="Advances outstanding" value={inr(b.farmers.advanceOutstanding)} />
          <StmtRow label="Bought from farmers" value={`${qty(b.farmers.kgBought)} · ${inrL(b.farmers.valueBought)}`} />
        </Stmt>
      </MCard>
      {own.length ? (
        <MCard title={<T w={700} size={13} color={C.muted}>Own expenses <T w={700} size={13} color={C.muted}>recorded by the supplier</T></T>} style={{ paddingBottom: 8 }}>
          <Stmt>
            {own.map((x, k) => <StmtRow key={x.name} first={k === 0} op={k ? '+' : ''} label={x.name} value={inr(x.v)} />)}
            <StmtRow op="=" eq label="Total own expenses" value={inr(own.reduce((t, x) => t + x.v, 0))} />
          </Stmt>
        </MCard>
      ) : null}
      {can(me, 'pay') && s.status === 'Active' ? <Btn label="Send funds" onPress={() => onForm('advance')} /> : null}
    </>
  );
}

// ── Supply: what the supplier bought from its farmers, last six months ─────
function SupplyTab({ s }: { s: SupplierDetail }) {
  const { data: buys, error } = useLoad<PurchaseRow[]>(`/purchases?supplierId=${s.id}`);
  const { data: m } = useLoad<Masters>('/masters');
  const [mat, setMat] = useState('');
  if (!buys) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const part = (p: PurchaseRow, k: 'kg' | 'value') => (mat ? p.lines.filter(l => l.materialId === mat).reduce((t, l) => t + (Number(l[k]) || 0), 0) : Number(p[k]) || 0);
  const L = buys.filter(p => !mat || p.lines.some(l => l.materialId === mat));
  const ms = lastMonths().map(mm => { const X = L.filter(p => monthOf(p.date) === mm); return { m: mm, kg: X.reduce((t, p) => t + part(p, 'kg'), 0), val: X.reduce((t, p) => t + part(p, 'value'), 0) }; });
  return (
    <>
      <Tiles>
        <Tile label="Bought from farmers" value={qty(L.reduce((t, p) => t + part(p, 'kg'), 0))} />
        <Tile label="Purchase value" value={inrL(L.reduce((t, p) => t + part(p, 'value'), 0))} />
      </Tiles>
      <Select value={mat} onChange={setMat} placeholder="Material" options={[{ value: '', label: 'All materials' }, ...(m?.materials ?? []).map(x => ({ value: x.id, label: x.en }))]} />
      <MCard style={{ paddingBottom: 8 }}>
        <Table cols={[{ label: 'Month' }, { label: 'Quantity', right: true }, { label: 'Value', right: true }]}
          rows={ms.map(d => ({
            key: d.m, cells: [mmy(d.m), d.kg ? qty(d.kg) : '—', d.val ? inrL(d.val) : '—'],
            onPress: d.kg || d.val ? () => router.push({ pathname: '/suppliers/[id]/month', params: { id: String(s.id), m: d.m, mat } }) : undefined,
          }))} />
      </MCard>
    </>
  );
}
