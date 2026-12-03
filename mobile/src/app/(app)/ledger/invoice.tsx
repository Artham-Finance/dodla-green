import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Btn, Card, ErrorBox, Field, KV, Loading, Muted, Note, Screen } from '@/components/ui';
import { LinesEditor, blankLine, lineTotals, linesBody, type LineDraft } from '@/components/lines-editor';
import { PhotoSlot } from '@/components/photo-picker';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/books';
import { dayText, inr, mt, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';
import { usePalette } from '@/lib/use-palette';

// Invoice to Dodla: new (no ?id), or an existing one — shown with its
// history, editable while Submitted, and answered while Dodla asks for details.
// The invoice value is the sum of the material lines (1 Dec).
export default function Invoice() {
  const c = usePalette();
  const { t } = useI18n();
  const { token, me } = useSession();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: masters } = useLoad<Masters>('/masters');
  const [inv, setInv] = useState<InvoiceDetail | null>(null);
  const [invNo, setInvNo] = useState(''), [date, setDate] = useState(todayIST()), [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([blankLine('dried')]), [doc, setDoc] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();

  useEffect(() => {
    if (!id) return;
    api<InvoiceDetail>(`/invoices/${id}`, { token }).then(i => {
      setInv(i); setInvNo(i.invNo); setDate(i.date);
      setLines(i.lines.map(l => ({ materialId: l.materialId, qty: String(l.qty), unit: l.unit, rate: l.rate ? String(l.rate) : '', value: String(l.value), manual: true })));
    }).catch(() => {});
  }, [id, token]);

  if (!masters || (id && !inv)) return <Screen><Loading /></Screen>;
  const editable = !inv || (['Submitted', 'Clarification needed'].includes(inv.status) && me?.status === 'Active');
  const clar = inv?.status === 'Clarification needed';
  const body = { invNo: invNo.trim(), date, lines: linesBody(lines), remarks: remarks || undefined };
  return (
    <Screen>
      {inv ? (
        <Card title={`${inv.invNo} · ${t(inv.status)}`}>
          <KV k={t('Date')} v={dayText(inv.date)} />
          <KV k={t('Quantity')} v={mt(inv.kg)} />
          <KV k={t('Value')} v={inr(inv.total)} />
          {inv.status === 'Accepted' ? <KV k={t('Accepted by Dodla')} v={`${mt(inv.acceptedKg)} · ${inr(inv.acceptedValue)}`} /> : null}
          {inv.history.slice().reverse().map((h, i) => (
            <View key={i} style={{ paddingTop: 6 }}>
              <Text style={{ color: c.ink, fontWeight: '600' }}>{t(h.status)} · {h.by}</Text>
              {h.note ? <Muted small>{h.note}</Muted> : null}
            </View>
          ))}
        </Card>
      ) : null}
      {clar ? <Note tone="amber" title={t('Clarification needed')}>{inv!.note}</Note> : null}
      {editable ? (
        <>
          <Card>
            <Field label={t('Invoice no.')} value={invNo} onChangeText={setInvNo} autoCapitalize="characters" />
            <Field label={t('Invoice date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
            <LinesEditor lines={lines} onChange={setLines} materials={masters.materials} />
            <Field label={clar ? t('Send reply') : t('Remarks')} value={remarks} onChangeText={setRemarks} multiline />
          </Card>
          {!inv ? <PhotoSlot title={t('Attach invoice')} uri={doc} onPicked={setDoc} /> : null}
          <ErrorBox>{error}</ErrorBox>
          <Btn label={inv ? (clar ? t('Send reply') : t('Save changes')) : t('Submit to Dodla')} busy={busy} disabled={!lineTotals(lines).value}
            onPress={() => (inv ? submit(`/invoices/${inv.id}`, body, { method: 'PATCH', done: () => t('Invoice {n} updated ({a})', { n: body.invNo, a: inr(lineTotals(lines).value) }) }) : submit('/invoices', body, { attach: { type: 'invoice', uri: doc } }))} />
        </>
      ) : null}
    </Screen>
  );
}
