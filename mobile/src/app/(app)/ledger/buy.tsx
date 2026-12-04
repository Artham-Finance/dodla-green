// Buy from farmer (prototype sSupForm; reference s14): one or more material
// lines. The value first recovers the farmer's outstanding advance; anything
// above becomes payable. "Attach supply bill" reads the bill and fills the
// farmer (matched from the consignor), date, material, quantity and value.
// With ?edit= it edits a saved purchase in place (1 Dec), with no scan.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { DateField } from '@/components/date-field';
import { LinesEditor, blankLine, lineTotals, linesBody, type LineDraft, type LineField } from '@/components/lines-editor';
import { FarmerSelect, FormPage, ScanStat } from '@/components/sup/parts';
import { OcrCheck, ScanBox } from '@/components/sup/scan';
import { Btn, ErrorBox, Field, FILLED, Loading } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { FarmerPage, FarmerRow } from '@/lib/books';
import { inr, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { filledCount, parseBill } from '@/lib/ocr-parse';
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
  // scan: which fields were filled, the farmer match line, and the "I have checked" tick
  const [filled, setFilled] = useState<Set<string>>(new Set()), [match, setMatch] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanned, setScanned] = useState(false), [checked, setChecked] = useState(false);
  const { submit, busy, error, setError } = useSubmit();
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

  // fill the form from the bill's text (web app fillFrom 'fewb')
  const onRead = (text: string) => {
    const active = farmers.filter(x => x.active);
    const r = parseBill(text, active);
    const fl = new Set<string>();
    if (r.date) { setDate(r.date); fl.add('date'); }
    if (r.material && masters.materials.some(m => m.id === r.material && m.active)) fl.add('materialId'); else delete r.material;
    if (r.qty) { fl.add('qty'); fl.add('unit'); }
    if (r.value) fl.add('value');
    setLines(ls => ls.map((l, i) => (i ? l : {
      ...l, materialId: r.material ?? l.materialId, qty: r.qty ? String(r.qty) : l.qty, unit: r.unit ?? l.unit,
      value: r.value ? String(r.value) : l.value, manual: r.value ? true : l.manual,
    })));
    const hit = r.farmerId ? active.find(x => x.id === r.farmerId) : undefined;
    if (hit) { setFid(hit.id); fl.add('farmer'); setMatch({ ok: true, text: t('Farmer suggested from the consignor name: {f} ({c}). Change it if this is wrong.', { f: hit.name, c: hit.code }) }); }
    else setMatch({ ok: false, text: t('Could not identify the farmer from the document. Please choose the farmer below.') });
    setFilled(fl);
    const n = filledCount(r);
    if (n) { setScanned(true); setChecked(false); }
    return n;
  };

  const save = () => {
    if (!f) return setError(t('Choose the farmer.'));
    if (scanned && !checked) return setError(t('Tick the box to confirm you checked the details read from the document.'));
    return editId
      ? submit(`/purchases/${editId}`, { farmerId: fid, date, lines: linesBody(lines), remarks: remarks || undefined }, { method: 'PATCH', done: r => t('Purchase updated') + ` · ${inr((r as { value?: number }).value ?? tot.value)}` })
      : submit<{ id: number; recovered: number; payableFromThis: number }>(`/farmers/${f.id}/purchases`, { date, lines: linesBody(lines), remarks: remarks || undefined, scanned }, {
        attach: { type: 'purchase', uri: bill },
        done: r => [t('{a} recovered against advance', { a: inr(r.recovered) }), r.payableFromThis ? t('{a} payable to farmer', { a: inr(r.payableFromThis) }) : ''].filter(Boolean).join(' · '),
      });
  };
  // what this supply does to the farmer's balance (prototype supPreview)
  const bal = f ? f.outstanding - f.payable : 0, adj = Math.min(tot.value, Math.max(bal, 0)), extra = tot.value - adj;
  return (
    <FormPage title={title} intro={editId ? t('Change what is wrong and save. The farmer’s statement is worked out again.') : t('Nothing is saved until you check the details and press Save.')}>
      {!editId ? <ScanBox kind="fewb" uri={bill} onPicked={setBill} onRead={onRead} /> : null}
      {!editId && match ? <ScanStat tone={match.ok ? 'ok' : 'bad'}>{match.text}</ScanStat> : null}
      <FarmerSelect farmers={farmers} value={fid} onChange={setFid} filled={filled.has('farmer')} />
      <DateField label={t('Supply date')} value={date} onChange={setDate} max={todayIST()} filled={filled.has('date')} />
      <LinesEditor lines={lines} onChange={setLines} materials={masters.materials} filled={filled as Set<LineField>} />
      {f && tot.value && !editId ? (
        <ScanStat tone={extra ? 'ok' : undefined}>
          {(f.outstanding ? t('{f} has {a} advance outstanding.', { f: f.name, a: inr(f.outstanding) }) : t('{f} has no advance outstanding.', { f: f.name }))
            + (f.payable ? ' ' + t('{a} is already payable.', { a: inr(f.payable) }) : '')}{'\n'}
          {t('This supply recovers {a}.', { a: inr(adj) })}
          {extra ? ' ' + t('{a} becomes payable to the farmer.', { a: inr(extra) }) : ''}
          {bal - tot.value > 0 ? ' ' + t('{a} of the advance stays outstanding.', { a: inr(bal - tot.value) }) : ''}
        </ScanStat>
      ) : null}
      <Field label={t('Remarks')} optional={t('optional')} value={remarks} onChangeText={setRemarks} style={filled.has('remarks') ? FILLED : undefined} />
      {scanned && !editId ? <OcrCheck checked={checked} onChange={v => { setChecked(v); setError(""); }} /> : null}
      <ErrorBox>{error}</ErrorBox>
      <Btn label={editId ? t('Save changes') : t('Save purchase')} busy={busy} disabled={!tot.value} onPress={save} />
    </FormPage>
  );
}
