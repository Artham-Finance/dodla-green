// Add a settlement adjustment (the prototype's MFORMS.adj; Admin and
// Management): credit or debit with the reason and approval reference.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { goBack } from '@/components/staff/kit';
import { Back, Btn, ErrorBox, Field, Label, Loading, PageHead, Screen, Select, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { num, todayIST } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

interface Pos { suppliers: { id: number; code: string; name: string; status: string }[] }
const DIRS = [['credit', 'Credit to supplier (Dodla owes more)'], ['debit', 'Debit to supplier (Dodla owes less)']] as const;

export default function Adjust() {
  const p = useLocalSearchParams<{ sid?: string }>();
  const pos = useLoad<Pos>('/funds-position');
  const [sid, setSid] = useState(p.sid ?? '');
  const [dir, setDir] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState(''), [reason, setReason] = useState(''), [date, setDate] = useState(todayIST());
  const { submit, busy, error } = useSubmit();
  if (!pos.data) return <Screen><Loading /></Screen>;
  const list = pos.data.suppliers, cur = list.find(x => String(x.id) === sid) ?? list[0];
  return (
    <Screen>
      <Back onPress={() => goBack(cur ? `/suppliers/${cur.id}` : '/reports')} />
      <PageHead title="Add a settlement adjustment" sub="For approved items outside invoices, e.g. a quality deduction or an approved reimbursement" />
      <Select label="Master supplier" value={cur ? String(cur.id) : ''} onChange={setSid}
        options={list.map(x => ({ value: String(x.id), label: `${x.name} · ${x.code}${x.status !== 'Active' ? ` (${x.status.toLowerCase()})` : ''}` }))} />
      <View style={{ gap: 6 }}>
        <Label>Type</Label>
        {DIRS.map(([v, l]) => {
          const on = dir === v;
          return (
            <Pressable key={v} onPress={() => setDir(v)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : C.card, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 14 }}>
              <T w={600} size={15} color={on ? C.bg : C.ink}>{l}</T>
            </Pressable>
          );
        })}
      </View>
      <Field label="Amount ₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label="Date" value={date} onChange={setDate} max={todayIST()} />
      <Field label="Reason and approval reference" value={reason} onChangeText={setReason} multiline />
      <ErrorBox>{error}</ErrorBox>
      <Btn label="Save adjustment" busy={busy} disabled={!cur || !num(amount) || !reason.trim()} onPress={() => submit('/adjustments', { supplierId: cur!.id, dir, amount: num(amount), reason, date })} />
    </Screen>
  );
}
