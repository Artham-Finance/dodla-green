// One master supplier on a phone (the prototype's mSupPage; reference shots
// d10 Ledger, d12 Supply): name, "MS-101 · Active", KYC ›, and two tabs.
// A new or rejected registration opens straight on its KYC page (supOpen).
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { MoneyForm, type FormKind } from '@/components/staff/forms';
import { goBack, inr, inrL, MCard, mmy, monthOf, plural, qty, Sub } from '@/components/staff/kit';
import { lastMonths, hasMat, matPart, type InvRow } from '@/components/staff/supply';
import { Back, Btn, ErrorBox, LinkArrow, Loading, PageHead, Screen, Seg, Select, Stmt, StmtRow, T, Table, TextLink, Tile, Tiles } from '@/components/ui';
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
  // the forms open as sheets over this page (?form=advance|settlement|adj from older links)
  const [form, setForm] = useState<FormKind | null>(f0 === 'advance' || f0 === 'settlement' || f0 === 'adj' ? f0 : null);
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

// ── Ledger: Funds disbursed − Items supplied − Repaid to Dodla = position ──
function LedgerTab({ s, onForm }: { s: SupplierDetail; onForm: (k: FormKind) => void }) {
  const { me } = useSession();
  const { data: b, error } = useLoad<Books>(`/suppliers/${s.id}/books`);
  const { data: m } = useLoad<Masters>('/masters');
  if (!b) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const a = b.account, net = a.net;
  const list = (k: 'recv' | 'supd' | 'repd') => () => router.push({ pathname: '/suppliers/[id]/list', params: { id: String(s.id), k } });
  // own expenses by category, in the master list's order
  const byCat = new Map<string, { name: string; v: number }>();
  for (const e of b.ownExpenses) { const x = byCat.get(e.categoryId) ?? { name: e.category ?? e.categoryId, v: 0 }; x.v += e.amount; byCat.set(e.categoryId, x); }
  const order = m?.supplierCategories.map(c => c.id) ?? [];
  const own = [...byCat.entries()].filter(([, x]) => x.v).sort(([p], [q]) => (order.indexOf(p) + 1 || 999) - (order.indexOf(q) + 1 || 999)).map(([, x]) => x);
  return (
    <>
      <MCard title="Ledger" style={{ paddingBottom: 8 }}>
        <Stmt>
          <StmtRow first label="Funds disbursed" value={inr(a.funds + a.paid)} onPress={list('recv')} />
          <StmtRow op="−" label="Items supplied" value={inr(a.accepted)} onPress={list('supd')} />
          <StmtRow op="−" label="Repaid to Dodla" value={inr(a.repd)} onPress={list('repd')} />
          {a.adjCr || a.adjDr ? <StmtRow op="−" label="Adjustments (credit − debit)" value={inr(a.adjCr - a.adjDr)} /> : null}
          {net >= 1 ? <StmtRow op="=" eq amber label="Payable to supplier" value={inr(net)} />
            : net <= -1 ? <StmtRow op="=" eq label="Receivable from supplier" value={inr(-net)} />
            : <StmtRow op="=" eq label="Settled" value={inr(0)} />}
        </Stmt>
        {a.pendN ? <T size={13.5} color={C.muted} style={{ paddingTop: 8 }}>{plural(a.pendN, 'invoice', 'invoices')} waiting for acceptance ({inr(a.pendVal)})</T> : null}
        {a.repPendN ? <T size={13.5} color={C.muted} style={{ paddingTop: 4 }}>{plural(a.repPendN, 'repayment', 'repayments')} waiting for approval ({inr(a.repPendVal)})</T> : null}
      </MCard>
      {own.length ? (
        <MCard title={<T w={700} size={13} color={C.muted}>Own expenses <T w={700} size={13} color={C.muted}>recorded by the supplier</T></T>} style={{ paddingBottom: 8 }}>
          <Stmt>
            {own.map((x, k) => <StmtRow key={x.name} first={k === 0} op={k ? '+' : ''} label={x.name} value={inr(x.v)} />)}
            <StmtRow op="=" eq label="Total own expenses" value={inr(own.reduce((t, x) => t + x.v, 0))} />
          </Stmt>
        </MCard>
      ) : null}
      {can(me, 'pay') && net >= 1 ? <Btn kind="good" label={`Pay ${inr(net)} owed`} onPress={() => onForm('settlement')} /> : null}
      {can(me, 'pay') && s.status === 'Active' ? <Btn kind={net >= 1 ? 'plain' : 'pri'} label="Send funds" onPress={() => onForm('advance')} /> : null}
      {can(me, 'decide') ? <TextLink label="Add an adjustment" onPress={() => onForm('adj')} /> : null}
    </>
  );
}

// ── Supply: accepted totals, material picker, last six months ──────────────
function SupplyTab({ s }: { s: SupplierDetail }) {
  const { data: invAll, error } = useLoad<InvRow[]>(`/invoices?supplierId=${s.id}`);
  const { data: m } = useLoad<Masters>('/masters');
  const [mat, setMat] = useState('');
  if (!invAll) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const invs = invAll.filter(i => i.status !== 'Rejected' && hasMat(i, mat));
  const kgSh = (i: InvRow) => (mat && i.kg ? matPart(i, mat, 'kg') / i.kg : 1);
  const valSh = (i: InvRow) => { if (!mat) return 1; const all = i.lines.reduce((t, l) => t + (l.value || 0), 0); return all ? matPart(i, mat, 'value') / all : kgSh(i); };
  const acc = invs.filter(i => i.status === 'Accepted');
  const pend = invs.filter(i => i.status === 'Submitted' || i.status === 'Clarification needed');
  const ms = lastMonths().map(mm => { const L = invs.filter(i => monthOf(i.date) === mm); return { m: mm, kg: L.reduce((t, i) => t + matPart(i, mat, 'kg'), 0), val: L.reduce((t, i) => t + i.total * valSh(i), 0) }; });
  return (
    <>
      <Tiles>
        <Tile label="Supplied (accepted)" value={qty(acc.reduce((t, i) => t + (i.acceptedKg ?? i.kg) * kgSh(i), 0))} />
        <Tile label="Value accepted" value={inrL(acc.reduce((t, i) => t + i.acceptedValue * valSh(i), 0))} />
      </Tiles>
      <Select value={mat} onChange={setMat} placeholder="Material" options={[{ value: '', label: 'All materials' }, ...(m?.materials ?? []).map(x => ({ value: x.id, label: x.en }))]} />
      <MCard style={{ paddingBottom: 8 }}>
        <Table cols={[{ label: 'Month' }, { label: 'Quantity', right: true }, { label: 'Value', right: true }]}
          rows={ms.map(d => ({
            key: d.m, cells: [mmy(d.m), d.kg ? qty(d.kg) : '—', d.val ? inrL(d.val) : '—'],
            onPress: d.kg || d.val ? () => router.push({ pathname: '/suppliers/[id]/month', params: { id: String(s.id), m: d.m, mat } }) : undefined,
          }))} />
      </MCard>
      {pend.length ? <Sub>{plural(pend.length, 'invoice', 'invoices')} waiting for acceptance · {inr(pend.reduce((t, i) => t + i.total, 0))}</Sub> : null}
    </>
  );
}
