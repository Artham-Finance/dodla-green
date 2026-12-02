import { useState } from 'react';
import { Btn, Card, Chips, ErrorBox, Field, Muted, Screen } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { STATES } from '@/lib/types';
import { useSubmit } from '@/lib/use-submit';

// Add a farmer (1 Dec rules): mobile is the farmer's ID; name, village, state,
// city; bank details optional. Aadhaar and other details are not asked.
export default function NewFarmer() {
  const { t } = useI18n();
  const { submit, busy, error } = useSubmit();
  const [v, setV] = useState({ mobile: '', name: '', village: '', state: 'Tamil Nadu' as (typeof STATES)[number], city: '', bankName: '', bankAccount: '', bankIfsc: '', bankHolder: '' });
  const set = (k: keyof typeof v) => (x: string) => setV(p => ({ ...p, [k]: x }));
  const body = Object.fromEntries(Object.entries(v).filter(([, x]) => x.trim()));
  return (
    <Screen>
      <Card>
        <Field label={t('Mobile number')} value={v.mobile} onChangeText={set('mobile')} keyboardType="phone-pad" maxLength={16} />
        <Field label={t('Name')} value={v.name} onChangeText={set('name')} autoComplete="name" />
        <Field label={t('Village')} value={v.village} onChangeText={set('village')} />
        <Chips label={t('State')} options={STATES.map(s => ({ value: s, label: t(s) }))} value={v.state} onChange={s => setV(p => ({ ...p, state: s }))} />
        <Field label={t('City')} value={v.city} onChangeText={set('city')} />
      </Card>
      <Card title={t('Bank details')}>
        <Muted small>{t('Bank details')} · optional</Muted>
        <Field label={t('Bank name')} value={v.bankName} onChangeText={set('bankName')} />
        <Field label={t('Account number')} value={v.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" />
        <Field label="IFSC" value={v.bankIfsc} onChangeText={x => set('bankIfsc')(x.toUpperCase())} autoCapitalize="characters" maxLength={11} />
        <Field label={t('Account holder name')} value={v.bankHolder} onChangeText={set('bankHolder')} />
      </Card>
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Add a farmer')} busy={busy} onPress={() => submit('/farmers', body)} />
    </Screen>
  );
}
