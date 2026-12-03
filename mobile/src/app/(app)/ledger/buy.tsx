import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Btn, Card, ErrorBox, Field, Loading, Muted, Note, Screen } from '@/components/ui';
import { FarmerPicker } from '@/components/farmer-picker';
import { LinesEditor, blankLine, lineTotals, linesBody, type LineDraft } from '@/components/lines-editor';
import { PhotoSlot } from '@/components/photo-picker';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { FarmerPage, FarmerRow } from '@/lib/books';
import { inr, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

// Buy from farmer: one or more material lines. The value first recovers the
// farmer's outstanding advance; anything above becomes payable. With ?edit=
// it edits a saved purchase in place (1 Dec).
export default function Buy() {
  const { t } = useI18n();
  const { token } = useSession();
  const params = useLocalSearchParams<{ fid?: string; edit?: string }>();
  const { data: farmers } = useLoad<FarmerRow[]>('/farmers');
  const { data: masters } = useLoad<Masters>('/masters');
  const [fid, setFid] = useState<number | null>(params.fid ? Number(params.fid) : null);
  const [lines, setLines] = useState<LineDraft[]>([blankLine('fresh')]);
  const [date, setDate] = useState(todayIST()), [remarks, setRemarks] = useState(''), [bill, setBill] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();
  const editId = params.edit ? Number(params.edit) : null;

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

  if (!farmers || !masters) return <Screen><Loading /></Screen>;
  const f = farmers.find(x => x.id === fid), tot = lineTotals(lines);
  const recover = f ? Math.min(tot.value, f.outstanding) : 0;
  const save = () => editId
    ? submit(`/purchases/${editId}`, { farmerId: fid, date, lines: linesBody(lines), remarks: remarks || undefined }, { method: 'PATCH', done: r => t('Purchase updated') + ` · ${inr((r as { value?: number }).value ?? tot.value)}` })
    : submit<{ id: number; recovered: number; payableFromThis: number }>(`/farmers/${fid}/purchases`, { date, lines: linesBody(lines), remarks: remarks || undefined }, {
      attach: { type: 'purchase', uri: bill },
      done: r => [t('{a} recovered against advance', { a: inr(r.recovered) }), r.payableFromThis ? t('{a} payable to farmer', { a: inr(r.payableFromThis) }) : ''].filter(Boolean).join(' · '),
    });
  return (
    <Screen>
      {editId ? <Muted>{t('Change what is wrong and save. The farmer’s statement is worked out again.')}</Muted> : null}
      <FarmerPicker farmers={farmers} value={fid} onChange={id => setFid(id || null)} />
      {f ? (
        <>
          <Card>
            <LinesEditor lines={lines} onChange={setLines} materials={masters.materials} />
            <Field label={t('Date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
            <Field label={t('Remarks')} value={remarks} onChangeText={setRemarks} />
          </Card>
          {!editId ? <PhotoSlot title={t('Attach supply bill')} uri={bill} onPicked={setBill} /> : null}
          {!editId && tot.value > 0 ? (
            <Note tone={tot.value > recover ? 'amber' : 'good'} title={t('Record purchase')}>
              {[t('{a} recovered against advance', { a: inr(recover) }), tot.value - recover > 0 ? t('{a} payable to farmer', { a: inr(tot.value - recover) }) : ''].filter(Boolean).join('\n')}
            </Note>
          ) : null}
          <ErrorBox>{error}</ErrorBox>
          <Btn label={editId ? t('Save changes') : t('Save purchase')} busy={busy} disabled={!tot.value} onPress={save} />
        </>
      ) : <Muted>{t('Choose the farmer.')}</Muted>}
    </Screen>
  );
}
