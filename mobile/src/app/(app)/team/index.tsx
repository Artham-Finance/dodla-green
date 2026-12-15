// My team (client request, 15 Dec 2026): the master supplier's main login adds
// up to three sub-users (accountant, yard manager, store keeper ...). They sign
// in with their own user ID and record into the same books; every entry shows
// who entered it. Only the main login sees this screen.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pill } from '@/components/staff/kit';
import { Back, Btn, BtnRow, Card, ErrorBox, Field, LinkArrow, Loading, Note, PageHead, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { fdTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import { mobileText, type Team, type TeamUser } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function TeamScreen() {
  const { me } = useSession();
  const { t } = useI18n();
  const owner = me?.kind === 'supplier' && me.owner !== false;
  const { data, error, loading, reload, setData } = useLoad<Team>(owner ? '/me/team' : null);
  if (!owner) return <Screen><Back onPress={() => router.back()} /><Note tone="bad">{t('Only the main login can manage the team.')}</Note></Screen>;
  const active = data?.users.filter(u => u.active).length ?? 0;
  const put = (u: TeamUser) => setData(d => d && { ...d, users: d.users.map(x => (x.id === u.id ? u : x)) });

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data} gap={14}>
      <Back onPress={() => router.back()} />
      <PageHead title={t('My team')} sub={t('Up to {n} more people can sign in for your business. Everything they record shows in your books, with their name.', { n: data?.max ?? 3 })} />
      <ErrorBox>{error}</ErrorBox>
      {!data ? <Loading /> : (
        <>
          {data.owner ? (
            <View style={s.card}>
              <T size={16} w={700} style={s.name}>{data.owner.name}  <T size={13} color={C.muted}>({t('Main login')})</T></T>
              <Line k={t('User ID')}><T mono size={14}>{data.owner.login}</T></Line>
              <Line k={t('Mobile')}><T mono size={14}>{mobileText(data.owner.mobile)}</T></Line>
            </View>
          ) : null}
          {data.users.map(u => <UserCard key={u.id} u={u} onChange={put} />)}
          {active < data.max ? <AddUser left={data.max - active} onAdded={u => setData(d => d && { ...d, users: [...d.users, u] })} />
            : <Note>{t('You have {n} sub-users. Switch one off to add someone else.', { n: data.max })}</Note>}
          <LinkArrow label={t('Team activity')} onPress={() => router.push('/team/activity')} />
          <LinkArrow label={t('Audit trail')} onPress={() => router.push('/team/audit')} />
        </>
      )}
    </Screen>
  );
}

function Line({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <View style={s.line}>
      <T w={600} size={13.5} color={C.muted}>{k}</T>
      <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

function UserCard({ u, onChange }: { u: TeamUser; onChange: (u: TeamUser) => void }) {
  const { token } = useSession();
  const { t, lang } = useI18n();
  const [pw, setPw] = useState(''), [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const run = async (what: string, f: () => Promise<void>) => {
    setBusy(what); setErr('');
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  };
  const toggle = () => run('active', async () => {
    const nu = await api<TeamUser>(`/me/team/${u.id}`, { method: 'PATCH', body: { active: !u.active }, token });
    onChange(nu);
    notify(nu.active ? t('{name} can sign in again', { name: nu.name }) : t('{name} is switched off', { name: nu.name }),
      nu.active ? undefined : t('They are signed out on every phone. Their past entries stay.'));
  });
  const reset = () => run('pw', async () => {
    await api(`/me/team/${u.id}/password`, { body: { password: pw }, token });
    setPw(''); setOpen(false);
    notify(t('Password changed'), t('Tell {name} the new password yourself. They are signed out on every phone.', { name: u.name }));
  });
  return (
    <View style={[s.card, !u.active && { opacity: 0.75 }]}>
      <T size={16} w={700} style={s.name}>{u.name}{u.job ? <T size={13} color={C.muted}>  ·  {t(u.job)}</T> : null}</T>
      <Line k={t('User ID')}><T mono size={14}>{u.login}</T></Line>
      {u.mobile ? <Line k={t('Mobile')}><T mono size={14}>{mobileText(u.mobile)}</T></Line> : null}
      <Line k={t('Status')}><Pill status={u.active ? 'Active' : 'Inactive'} label={u.active ? t('Can sign in') : t('Switched off')} /></Line>
      <Line k={t('Last used')}><T size={14}>{u.lastSeenAt ? fdTime(u.lastSeenAt, lang) : t('Not yet')}</T></Line>
      <BtnRow>
        <Btn small kind="plain" label={t('Their entries')} onPress={() => router.push({ pathname: '/team/activity', params: { by: u.name } })} />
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

function AddUser({ left, onAdded }: { left: number; onAdded: (u: TeamUser) => void }) {
  const { token } = useSession();
  const { t } = useI18n();
  const [name, setName] = useState(''), [job, setJob] = useState(''), [login, setLogin] = useState('');
  const [mobile, setMobile] = useState(''), [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const add = async () => {
    setBusy(true); setErr('');
    try {
      const u = await api<TeamUser>('/me/team', { body: { name, job, login, mobile: mobile || undefined, password: pw }, token });
      onAdded(u); setName(''); setJob(''); setLogin(''); setMobile(''); setPw('');
      notify(t('{name} added', { name: u.name }), t('User ID {id}. Tell them the password yourself.', { id: u.login }));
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
      <T size={13} color={C.muted}>{t('They can add farmers, pay, buy, take repayments and record own expenses. Only you can manage the team.')}</T>
      <ErrorBox>{err}</ErrorBox>
      <Btn label={t('Add person')} onPress={add} busy={busy} disabled={name.trim().length < 2 || login.length < 4 || pw.length < 8} />
    </Card>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  name: { paddingBottom: 10, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: C.line },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
