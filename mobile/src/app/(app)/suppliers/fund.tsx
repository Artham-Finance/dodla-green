// Send funds to a master supplier, or record a settlement payment (the
// prototype's MFORMS.fund; reference shot d18). A UTR is required; a
// settlement cannot be more than Dodla owes for accepted supply.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { pickPhoto } from '@/components/photo-picker';
import { goBack, inr, InfoStrip, posText } from '@/components/staff/kit';
import { Back, Btn, ErrorBox, Field, Loading, PageHead, PhotoBox, Screen, Select, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Books } from '@/lib/books';
import { num, todayIST } from '@/lib/format';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

interface Pos { suppliers: { id: number; code: string; name: string; status: string }[] }

export default function SendFunds() {
  const p = useLocalSearchParams<{ sid?: string; kind?: 'advance' | 'settlement' }>();
  const kind = p.kind === 'settlement' ? 'settlement' : 'advance';
  const pos = useLoad<Pos>('/funds-position');
  const { data: masters } = useLoad<Masters>('/masters');
  const list = (pos.data?.suppliers ?? []).filter(x => x.status === 'Active' || (kind === 'settlement' && x.status === 'Suspended'));
  const [sid, setSid] = useState(p.sid ?? '');
  const cur = list.find(x => String(x.id) === sid) ?? list[0];
  const { data: books } = useLoad<Books>(cur ? `/suppliers/${cur.id}/books` : null);
  const banks = (masters?.bankAccounts ?? []).filter(b => b.active);
  const [amount, setAmount] = useState<string | null>(null), [utr, setUtr] = useState(''), [date, setDate] = useState(todayIST());
  const [acct, setAcct] = useState(''), [purpose, setPurpose] = useState(kind === 'advance' ? 'Advance for farmer procurement' : 'Settlement for accepted supplies');
  const [remarks, setRemarks] = useState(''), [photo, setPhoto] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();
  if (!pos.data || !masters) return <Screen><Loading /></Screen>;

  const owed = books && books.account.net > 0 ? Math.round(books.account.net) : 0;
  const amt = amount ?? (kind === 'settlement' && owed ? String(owed) : '');
  const a = books?.account;
  const send = () => submit('/funds', {
    supplierId: cur?.id, kind, amount: num(amt), utr, date, bankAccount: acct || banks[0]?.label || undefined, purpose: purpose || undefined, remarks: remarks || undefined,
  }, { attach: { type: 'fund', uri: photo } });

  return (
    <Screen>
      <Back onPress={() => goBack(cur ? `/suppliers/${cur.id}` : '/reports')} />
      <PageHead title={kind === 'advance' ? 'Send funds to a master supplier' : 'Record a settlement payment'}
        sub={kind === 'advance' ? 'Lump-sum advance for farmer advances and operating costs' : 'Payment for accepted supply above the funds already sent'} />
      <Select label="Master supplier" value={cur ? String(cur.id) : ''} onChange={v => { setSid(v); setAmount(null); }}
        options={list.map(x => ({ value: String(x.id), label: `${x.name} · ${x.code}${x.status !== 'Active' ? ` (${x.status.toLowerCase()})` : ''}` }))} placeholder="Choose the master supplier" />
      {a && books ? <InfoStrip>{posText(a.net)} · funds available with supplier {inr(books.fundsInHand.available)}{a.pendN ? ` · ${inr(a.pendVal)} invoices awaiting acceptance` : ''}</InfoStrip> : null}
      <Field label="Amount ₹" value={amt} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label="Date" value={date} onChange={setDate} max={todayIST()} />
      <Field label="UTR / payment reference" value={utr} onChangeText={x => setUtr(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: 'JetBrainsMono_500Medium' }} />
      {banks.length ? <Select label="Paid from" value={acct || banks[0].label} onChange={setAcct} options={banks.map(b => ({ value: b.label, label: b.label }))} />
        : <View style={{ gap: 6 }}><T w={700} size={13.5}>Paid from</T><T size={13} color={C.muted}>No Dodla bank accounts yet. The Admin adds them under Settings → Masters.</T></View>}
      <Field label="Purpose" value={purpose} onChangeText={setPurpose} />
      <Field label="Remarks" optional="optional" value={remarks} onChangeText={setRemarks} />
      <PhotoBox title="Payment proof" sub={photo ? 'Added · tap to change' : 'Optional · bank advice or screenshot'} done={!!photo} onPress={async () => { const u = await pickPhoto('library'); if (u) setPhoto(u); }} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label="Save" busy={busy} disabled={!cur || !num(amt) || !utr.trim()} onPress={send} />
    </Screen>
  );
}
