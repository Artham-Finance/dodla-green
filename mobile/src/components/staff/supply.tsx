// Supply to Dodla worked out from the invoices (the prototype's supplyMonth,
// matPart, and the month drill-down dwMonth for all master suppliers).
import { View } from 'react-native';

import { addMonths, curMonth, inr, KVGrid, LinkBtn, mmy, monthOf, qty } from '@/components/staff/kit';
import { DwSheet } from '@/components/staff/sheet';
import { T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Line } from '@/lib/books';

export interface InvRow { id: number; invNo: string; date: string; total: number; kg: number; status: string; acceptedValue: number; acceptedKg?: number; scanned?: boolean; supplierId: number; supplier: string; lines: Line[] }
export interface LiveSup { id: number; code: string; name: string; status: string }

/** kg supplied and invoice value in a month (invoices not rejected), for one supplier or all */
export function supplyMonth(invs: InvRow[], m: string, sid?: number) {
  const L = invs.filter(i => i.status !== 'Rejected' && monthOf(i.date) === m && (!sid || i.supplierId === sid));
  return { m, supplied: L.reduce((a, i) => a + i.kg, 0), invVal: L.reduce((a, i) => a + i.total, 0) };
}
/** the chosen material's share of an invoice (whole invoice when no material is chosen) */
export const hasMat = (i: InvRow, mat: string) => !mat || i.lines.some(l => l.materialId === mat);
export const matPart = (i: InvRow, mat: string, k: 'kg' | 'value') => (mat ? i.lines.filter(l => l.materialId === mat).reduce((a, l) => a + (Number(l[k]) || 0), 0) : k === 'kg' ? i.kg : i.total);
export const lastMonths = (n = 6) => { const cur = curMonth(); return Array.from({ length: n }, (_, k) => addMonths(cur, -k)); };

// d07b: one month, all master suppliers; ‹ previous / next › month
export function MonthSheet({ m, invs, sups, onMonth, onClose }: { m: string | null; invs: InvRow[]; sups: LiveSup[]; onMonth: (m: string) => void; onClose: () => void }) {
  if (!m) return null;
  const d = supplyMonth(invs, m), prev = addMonths(m, -1), next = addMonths(m, 1);
  return (
    <DwSheet visible onClose={onClose} title={mmy(m)} sub="All master suppliers">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <LinkBtn label={`‹ ${mmy(prev)}`} onPress={() => onMonth(prev)} />
        {next <= curMonth() ? <LinkBtn label={`${mmy(next)} ›`} onPress={() => onMonth(next)} /> : null}
      </View>
      <KVGrid rows={[['Supplied to Dodla', qty(d.supplied)]]} />
      <T w={700} size={12.5} color={C.muted} style={{ letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 4 }}>By master supplier</T>
      {sups.map(x => {
        const dd = supplyMonth(invs, m, x.id);
        return (
          <View key={x.id} style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 }}>
            <T w={600} size={15.5} style={{ paddingBottom: 8, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: C.line }}>{x.name}</T>
            <CardKV k="Supplied" v={qty(dd.supplied)} />
            <CardKV k="Invoice value" v={inr(dd.invVal)} />
          </View>
        );
      })}
    </DwSheet>
  );
}
function CardKV({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10 }}>
      <T w={600} size={14} color={C.muted}>{k}</T>
      <T size={14.5}>{v}</T>
    </View>
  );
}
