// Delete an advance, a repayment or a purchase entered by mistake (client
// request, 31 Dec 2026): shows the entry and what its removal does to the
// farmer's balance and the Dodla funds, and asks for a reason. The record
// stays in the audit trail with who deleted it.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FormPage, KvGrid, ScanStat } from '@/components/sup/parts';
import { billNo, LineTable } from '@/components/sup/sheets';
import { Btn, ErrorBox, Field, Loading, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { FarmerPage } from '@/lib/books';
import { fdY, inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

type Kind = 'advance' | 'repayment' | 'purchase';
const TITLE: Record<Kind, string> = { advance: 'Delete advance', repayment: 'Delete repayment', purchase: 'Delete purchase' };

export default function DeleteEntry() {
  const { t, lang } = useI18n();
  const p = useLocalSearchParams<{ kind: Kind; id: string; fid: string }>();
  const kind: Kind = p.kind in TITLE ? p.kind : 'advance';
  const { data: d, error: loadError } = useLoad<FarmerPage>(`/farmers/${p.fid}`);
  const [why, setWhy] = useState('');
  const { submit, busy, error, setError } = useSubmit();
  const title = t(TITLE[kind]);
  if (!d) return <FormPage title={title}>{loadError ? <ErrorBox>{loadError}</ErrorBox> : <Loading />}</FormPage>;

  const pur = kind === 'purchase' ? d.purchases.find(x => String(x.id) === p.id) : undefined;
  const ent = kind === 'purchase' ? undefined : (kind === 'advance' ? d.advances : d.repayments).find(x => String(x.id) === p.id);
  const x = pur ?? ent;
  if (!x) return <FormPage title={title}><ErrorBox>{t('Entry not found.')}</ErrorBox></FormPage>;
  const amount = pur ? pur.value : ent!.amount;
  // the farmer's balance without this entry (> 0: the farmer owes)
  const bal = d.statement.outstanding - d.statement.payable + (kind === 'advance' ? -amount : amount);
  // repaid more than would be left: the server refuses, so say why at once
  const s = d.statement, blocked = kind === 'advance' && s.repaid > s.advanceGiven + s.paidToFarmer - amount + 0.5;
  const effect = blocked ? t('The farmer has already repaid this advance, fully or in part. Delete or correct the repayment first.') : [
    bal >= 0.5 ? t('After deleting, {f} owes {a}.', { f: d.farmer.name, a: inr(bal) })
      : bal <= -0.5 ? t('After deleting, {a} is payable to {f}.', { f: d.farmer.name, a: inr(-bal) })
      : t('After deleting, nothing is outstanding with {f}.', { f: d.farmer.name }),
    kind === 'advance' ? t('{a} goes back to your Dodla funds.', { a: inr(amount) }) : kind === 'repayment' ? t('{a} is taken out of your Dodla funds.', { a: inr(amount) }) : '',
  ].filter(Boolean).join(' ');
  return (
    <FormPage title={title} intro={<T size={14} color={C.muted}>{d.farmer.name} · {d.farmer.code}</T>}>
      <KvGrid rows={[
        [t('Amount'), inr(amount)], [t('Date'), fdY(x.date, lang)],
        pur ? [t('Bill no.'), billNo(pur.id), 'mono'] : [t('Payment mode'), t(ent!.mode)],
        x.remarks ? [t('Remarks'), x.remarks] : null,
      ]} />
      {pur ? <LineTable lines={pur.lines} /> : null}
      <ScanStat tone={blocked ? 'bad' : 'warn'}>{effect}</ScanStat>
      {blocked ? null : (
        <>
          <Field label={t('Reason for deleting')} value={why} onChangeText={v => { setWhy(v); setError(''); }} placeholder={t('e.g. entered twice')} />
          <T size={14} color={C.muted}>{t('Required. Dodla sees this reason. This cannot be undone.')}</T>
          <ErrorBox>{error}</ErrorBox>
          <Btn kind="bad" label={title} busy={busy} onPress={() => {
            if (!why.trim()) return setError(t('Write the reason for deleting.'));
            submit(`/${kind}s/${p.id}/delete`, { why: why.trim() });
          }} />
        </>
      )}
    </FormPage>
  );
}
