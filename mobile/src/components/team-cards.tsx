// The team cards (one per sub-user, and the add form), shared by the master
// supplier's My team screen (base /me/team) and the supplier page for Dodla
// Admin and Management (base /suppliers/:id/team, 16 Dec 2026).
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pill } from '@/components/staff/kit';
import { Btn, BtnRow, Card, ErrorBox, Field, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { fdTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import { mobileText, type TeamUser } from '@/lib/types';

export function Line({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <View style={teamStyles.line}>
      <T w={600} size={13.5} color={C.muted}>{k}</T>
      <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

export function UserCard({ u, base, staff, onChange }: { u: TeamUser; base: string; staff?: boolean; onChange: (u: TeamUser) => void }) {
  const { token } = useSession();
  const { t, lang } = useI18n();
  const [pw, setPw] = useState(''), [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const run = async (what: string, f: () => Promise<void>) => {
    setBusy(what); setErr('');
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  };
  const toggle = () => run('active', async () => {
    const nu = await api<TeamUser>(`${base}/${u.id}`, { method: 'PATCH', body: { active: !u.active }, token });
    onChange(nu);
    notify(nu.active ? t('{name} can sign in again', { name: nu.name }) : t('{name} is switched off', { name: nu.name }),
      nu.active ? undefined : t('They are signed out on every phone. Their past entries stay.'));
  });
  const reset = () => run('pw', async () => {
    await api(`${base}/${u.id}/password`, { body: { password: pw }, token });
    setPw(''); setOpen(false);
    notify(t('Password changed'), t('Tell {name} the new password yourself. They are signed out on every phone.', { name: u.name }));
  });
  return (
    <View style={[teamStyles.card, !u.active && { opacity: 0.75 }]}>
      <T size={16} w={700} style={teamStyles.name}>{u.name}{u.job ? <T size={13} color={C.muted}>  ·  {t(u.job)}</T> : null}</T>
      <Line k={t('User ID')}><T mono size={14}>{u.login}</T></Line>
      {u.mobile ? <Line k={t('Mobile')}><T mono size={14}>{mobileText(u.mobile)}</T></Line> : null}
      <Line k={t('Status')}><Pill status={u.active ? 'Active' : 'Inactive'} label={u.active ? t('Can sign in') : t('Switched off')} /></Line>
      <Line k={t('Last used')}><T size={14}>{u.lastSeenAt ? fdTime(u.lastSeenAt, lang) : t('Not yet')}</T></Line>
      <BtnRow>
        {staff ? null : <Btn small kind="plain" label={t('Their entries')} onPress={() => router.push({ pathname: '/team/activity', params: { by: u.name } })} />}
        {u.active ? <Btn small kind="plain" label={t('Change password')} onPress={() => setOpen(o => !o)} /> : null}
        <Btn small kind={u.active ? 'bad' : 'plain'} label={u.active ? t('Switch off') : t('Switch on')} busy={busy === 'active'} disabled={!!busy} onPress={toggle} />
      </BtnRow>
      {open ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Field value={pw} onChangeText={setPw} placeholder={t('New password')} autoCapitalize="none" autoCorrect={false} accessibilityLabel={t('New password')} /></View>
          <Btn small label={t('Save')} onPress={reset} busy={busy === 'pw'} disabled={pw.length < 8 || !!busy} />
        </View>
      ) : null}
      <ErrorBox>{err}</ErrorBox>
    </View>
  );
}

const JOBS = ['Accountant', 'Yard manager', 'Stock keeper', 'Store keeper'];

export function AddUser({ base, staff, left, onAdded }: { base: string; staff?: boolean; left: number; onAdded: (u: TeamUser) => void }) {
  const { token } = useSession();
  const { t } = useI18n();
  const [name, setName] = useState(''), [job, setJob] = useState(''), [login, setLogin] = useState('');
  const [mobile, setMobile] = useState(''), [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const add = async () => {
    setBusy(true); setErr('');
    try {
      const u = await api<TeamUser>(base, { body: { name, job, login, mobile: mobile || undefined, password: pw }, token });
      onAdded(u); setName(''); setJob(''); setLogin(''); setMobile(''); setPw('');
      notify(t('{name} added', { name: u.name }), staff ? `User ID ${u.login}. Give the user ID and password to the master supplier or to ${u.name}.` : t('User ID {id}. Tell them the password yourself.', { id: u.login }));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Card title={t('Add a person')} style={{ gap: 12 }}>
      <T size={13} color={C.muted}>{t('{n} of 3 places free.', { n: left })}</T>
      <Field label={t('Name')} value={name} onChangeText={setName} autoComplete="name" />
      <Field label={t('Job')} optional={t('optional')} value={job} onChangeText={setJob} placeholder={t('e.g. Accountant')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4 }}>
        {JOBS.map(j => <Btn key={j} small kind={job === t(j) ? 'good' : 'plain'} label={t(j)} onPress={() => setJob(t(j))} />)}
      </View>
      <Field label={t('User ID')} value={login} onChangeText={v => setLogin(v.toLowerCase().trim())} autoCapitalize="none" autoCorrect={false} hint={t('At least 4 letters or numbers. They sign in with this.')} />
      <Field label={t('Mobile')} optional={t('optional')} value={mobile} onChangeText={setMobile} keyboardType="phone-pad" hint={t('They can also sign in with their mobile number.')} />
      <Field label={t('Password')} value={pw} onChangeText={setPw} autoCapitalize="none" autoCorrect={false} placeholder={t('At least 8 characters')} />
      <T size={13} color={C.muted}>{staff ? 'They can add farmers, pay, buy, take repayments and record own expenses for this master supplier. The main login can also see and manage them.' : t('They can add farmers, pay, buy, take repayments and record own expenses. Only you and Dodla can manage the team.')}</T>
      <ErrorBox>{err}</ErrorBox>
      <Btn label={t('Add person')} onPress={add} busy={busy} disabled={name.trim().length < 2 || login.length < 4 || pw.length < 8} />
    </Card>
  );
}

export const teamStyles = StyleSheet.create({
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  name: { paddingBottom: 10, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: C.line },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
