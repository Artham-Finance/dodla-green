// Invoice to Dodla (prototype sInvForm; reference s17): new (no ?id), edited
// while Submitted, or updated and resent when Dodla asked a question. The
// invoice value is the sum of the material lines (1 Dec). An accepted or
// rejected invoice cannot be changed: it is shown read only.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { DateField } from '@/components/date-field';
import { LinesEditor, blankLine, lineTotals, linesBody, type LineDraft, type LineField } from '@/components/lines-editor';
import { FormPage } from '@/components/sup/parts';
import { OcrCheck, ScanBox } from '@/components/sup/scan';
import { LineTable } from '@/components/sup/sheets';
import { Btn, ErrorBox, Field, FILLED, Loading, Note, StatusBadge } from '@/components/ui';
import { MONO } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/books';
import { inr, todayIST } from '@/lib/format';
import { filledCount, parseInvoice } from '@/lib/ocr-parse';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

export default function Invoice() {
  const { t } = useI18n();
  const { token, me } = useSession();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: masters } = useLoad<Masters>('/masters');
  const [inv, setInv] = useState<InvoiceDetail | null>(null);
  const [invNo, setInvNo] = useState(''), [date, setDate] = useState(todayIST()), [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([blankLine()]), [doc, setDoc] = useState<string | null>(null);
  const [filled, setFilled] = useState<Set<string>>(new Set()), [scanned, setScanned] = useState(false), [checked, setChecked] = useState(false);
  const { submit, busy, error, setError } = useSubmit();

  useEffect(() => {
    if (!id) return;
    api<InvoiceDetail>(`/invoices/${id}`, { token }).then(i => {
      setInv(i); setInvNo(i.invNo); setDate(i.date);
      if (i.status !== 'Clarification needed') setRemarks(i.remarks ?? '');
      setLines(i.lines.map(l => ({ materialId: l.materialId, qty: String(l.qty), unit: l.unit, rate: l.rate ? String(l.rate) : '', value: String(l.value), manual: true })));
    }).catch(() => {});
  }, [id, token]);

  const clar = inv?.status === 'Clarification needed';
  const editable = !inv || (['Submitted', 'Clarification needed'].includes(inv.status) && me?.status === 'Active');
  const title = !inv ? t('Submit a sales invoice') : !editable ? inv.invNo : clar ? t('Update invoice') : t('Edit invoice');
  if (!masters || (id && !inv)) return <FormPage title={title}><Loading /></FormPage>;
  const intro = clar ? <Note title={t('Dodla says:')}>{inv!.note}</Note>
    : inv && editable ? t('You can change the invoice until Dodla accepts it.')
    : !inv ? t('For items you sent to Dodla. Attach the invoice, check the details, then submit.') : undefined;

  if (inv && !editable) return (
    <FormPage title={title}>
      <StatusBadge status={inv.status} />
      <LineTable lines={inv.lines} />
      {inv.note ? <Note title={t('Dodla says:')}>{inv.note}</Note> : null}
    </FormPage>
  );

  // fill the form from the invoice's text (web app fillFrom 'inv')
  const onRead = (text: string) => {
    const r = parseInvoice(text), fl = new Set<string>();
    if (r.invNo) { setInvNo(r.invNo); fl.add('invNo'); }
    if (r.date) { setDate(r.date); fl.add('date'); }
    if (r.material && masters.materials.some(m => m.id === r.material && m.active)) fl.add('materialId'); else delete r.material;
    if (r.qty) { fl.add('qty'); fl.add('unit'); }
    if (r.value) fl.add('value');
    setLines(ls => ls.map((l, i) => (i ? l : { ...l, materialId: r.material ?? l.materialId, qty: r.qty ? String(r.qty) : l.qty, unit: r.unit ?? l.unit, value: r.value ? String(r.value) : l.value, manual: r.value ? true : l.manual })));
    setFilled(fl);
    const n = filledCount(r);
    if (n) { setScanned(true); setChecked(false); }
    return n;
  };
  const body = { invNo: invNo.trim(), date, lines: linesBody(lines), remarks: remarks || undefined };
  const save = () => {
    if (scanned && !checked) return setError(t('Tick the box to confirm you checked the details read from the document.'));
    return inv
      ? submit(`/invoices/${inv.id}`, body, { method: 'PATCH', done: () => t('Invoice {n} updated ({a})', { n: body.invNo, a: inr(lineTotals(lines).value) }) })
      : submit('/invoices', { ...body, scanned }, { attach: { type: 'invoice', uri: doc } });
  };
  return (
    <FormPage title={title} intro={intro}>
      {!inv ? <ScanBox kind="inv" uri={doc} onPicked={setDoc} onRead={onRead} /> : null}
      <Field label={t('Invoice no.')} value={invNo} onChangeText={setInvNo} autoCapitalize="characters" autoCorrect={false} style={[{ fontFamily: MONO }, filled.has('invNo') && FILLED]} />
      <DateField label={t('Invoice date')} value={date} onChange={setDate} max={todayIST()} filled={filled.has('date')} />
      <LinesEditor lines={lines} onChange={setLines} materials={masters.materials} filled={filled as Set<LineField>} />
      <Field label={clar ? t('Your reply') : t('Remarks')} optional={clar ? undefined : t('optional')} value={remarks} onChangeText={setRemarks} />
      {scanned ? <OcrCheck checked={checked} onChange={v => { setChecked(v); setError(""); }} /> : null}
      <ErrorBox>{error}</ErrorBox>
      <Btn label={clar ? t('Resend to Dodla') : inv ? t('Save changes') : t('Submit to Dodla')} busy={busy} disabled={!lineTotals(lines).value}
        onPress={save} />
    </FormPage>
  );
}
