// Buy from farmer (prototype sSupForm; reference s14): one or more material
// lines. The value first recovers the farmer's outstanding advance; anything
// above becomes payable. With ?edit= it edits a saved purchase in place (1 Dec).
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { DateField } from '@/components/date-field';
import { LinesEditor, blankLine, lineTotals, linesBody, type LineDraft } from '@/components/lines-editor';
import { AttachBox, FarmerSelect, FormPage, ScanStat } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, Loading } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { FarmerPage, FarmerRow } from '@/lib/books';
import { inr, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

export default function Buy() {
  const { t } = useI18n();
  const { token } = useSession();
  const params = useLocalSearchParams<{ fid?: string; edit?: string }>();
  const { data: farmers } = useLoad<FarmerRow[]>('/farmers');
  const { data: masters } = useLoad<Masters>('/masters');
  const [fid, setFid] = useState<number | null>(params.fid ? Number(params.fid) : null);
  const [lines, setLines] = useState<LineDraft[]>([blankLine()]);
  const [date, setDate] = useState(todayIST()), [remarks, setRemarks] = useState(''), [bill, setBill] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();
  const editId = params.edit ? Number(params.edit) : null;
  const title = editId ? t('Edit purchase') : t('Record items bought');

  // load the purchase being edited
  useEffect(() => {
    if (!editId || !params.fid) return;
    api<FarmerPage>(`/farmers/${params.fid}`, { token }).then(d => {
      const p = d.purchases.find(x => x.id === editId);
      if (!p) return;
      setDate(p.date); setRemarks(p.remarks ?? '');
      setLines(p.lines.map(l => ({ materialId: l.materialId, qty: String(l.qty), unit: l.unit, rate: l.rate ? String(l.rate) : '', value: String(l.value), manual: true })));
    }).catch(() => {});
  }, [editId, params.fid, token]);

  if (!farmers || !masters) return <FormPage title={title}><Loading /></FormPage>;
  const f = farmers.find(x => x.id === fid), tot = lineTotals(lines);
  const save = () => {
    if (!f) return;
    return editId
      ? submit(`/purchases/${editId}`, { farmerId: fid, date, lines: linesBody(lines), remarks: remarks || undefined }, { method: 'PATCH', done: r => t('Purchase updated') + ` · ${inr((r as { value?: number }).value ?? tot.value)}` })
      : submit<{ id: number; recovered: number; payableFromThis: number }>(`/farmers/${f.id}/purchases`, { date, lines: linesBody(lines), remarks: remarks || undefined }, {
        attach: { type: 'purchase', uri: bill },
        done: r => [t('{a} recovered against advance', { a: inr(r.recovered) }), r.payableFromThis ? t('{a} payable to farmer', { a: inr(r.payableFromThis) }) : ''].filter(Boolean).join(' · '),
      });
  };
  // what this supply does to the farmer's balance (prototype supPreview)
  const bal = f ? f.outstanding - f.payable : 0, adj = Math.min(tot.value, Math.max(bal, 0)), extra = tot.value - adj;
  return (
    <FormPage title={title} intro={editId ? t('Change what is wrong and save. The farmer’s statement is worked out again.') : t('Nothing is saved until you check the details and press Save.')}>
      {!editId ? <AttachBox title={t('Attach supply bill')} sub={t('Photo or scan')} uri={bill} onPicked={setBill} /> : null}
      <FarmerSelect farmers={farmers} value={fid} onChange={setFid} />
      <DateField label={t('Supply date')} value={date} onChange={setDate} max={todayIST()} />
      <LinesEditor lines={lines} onChange={setLines} materials={masters.materials} />
      {f && tot.value && !editId ? (
        <ScanStat tone={extra ? 'ok' : undefined}>
          {(f.outstanding ? t('{f} has {a} advance outstanding.', { f: f.name, a: inr(f.outstanding) }) : t('{f} has no advance outstanding.', { f: f.name }))
            + (f.payable ? ' ' + t('{a} is already payable.', { a: inr(f.payable) }) : '')}{'\n'}
          {t('This supply recovers {a}.', { a: inr(adj) })}
          {extra ? ' ' + t('{a} becomes payable to the farmer.', { a: inr(extra) }) : ''}
          {bal - tot.value > 0 ? ' ' + t('{a} of the advance stays outstanding.', { a: inr(bal - tot.value) }) : ''}
        </ScanStat>
      ) : null}
      <Field label={t('Remarks')} optional={t('optional')} value={remarks} onChangeText={setRemarks} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={editId ? t('Save changes') : t('Save purchase')} busy={busy} disabled={!f || !tot.value} onPress={save} />
    </FormPage>
  );
}
