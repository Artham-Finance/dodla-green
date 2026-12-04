// Invoice to Dodla (prototype sInvForm; reference s17): new (no ?id), edited
// while Submitted, or updated and resent when Dodla asked a question. The
// invoice value is the sum of the material lines (1 Dec). An accepted or
// rejected invoice cannot be changed: it is shown read only.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { DateField } from '@/components/date-field';
import { LinesEditor, blankLine, lineTotals, linesBody, type LineDraft } from '@/components/lines-editor';
import { AttachBox, FormPage, Timeline } from '@/components/sup/parts';
import { LineTable } from '@/components/sup/sheets';
import { Btn, Card, ErrorBox, Field, Loading, Note, StatusBadge } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/books';
import { fdTime, inr, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

export default function Invoice() {
  const { t, lang } = useI18n();
  const { token, me } = useSession();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: masters } = useLoad<Masters>('/masters');
  const [inv, setInv] = useState<InvoiceDetail | null>(null);
  const [invNo, setInvNo] = useState(''), [date, setDate] = useState(todayIST()), [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([blankLine()]), [doc, setDoc] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();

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
      <Card title={t('History')}><Timeline items={inv.history.map(h => ({ title: t(h.status), by: h.by, note: h.note, at: fdTime(h.at, lang) }))} /></Card>
    </FormPage>
  );

  const body = { invNo: invNo.trim(), date, lines: linesBody(lines), remarks: remarks || undefined };
  return (
    <FormPage title={title} intro={intro}>
      {!inv ? <AttachBox title={t('Attach invoice')} sub={t('Photo or scan')} uri={doc} onPicked={setDoc} /> : null}
      <Field label={t('Invoice no.')} value={invNo} onChangeText={setInvNo} autoCapitalize="characters" autoCorrect={false} />
      <DateField label={t('Invoice date')} value={date} onChange={setDate} max={todayIST()} />
      <LinesEditor lines={lines} onChange={setLines} materials={masters.materials} />
      <Field label={clar ? t('Your reply') : t('Remarks')} optional={clar ? undefined : t('optional')} value={remarks} onChangeText={setRemarks} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={clar ? t('Resend to Dodla') : inv ? t('Save changes') : t('Submit to Dodla')} busy={busy} disabled={!lineTotals(lines).value}
        onPress={() => (inv
          ? submit(`/invoices/${inv.id}`, body, { method: 'PATCH', done: () => t('Invoice {n} updated ({a})', { n: body.invNo, a: inr(lineTotals(lines).value) }) })
          : submit('/invoices', body, { attach: { type: 'invoice', uri: doc } }))} />
    </FormPage>
  );
}
