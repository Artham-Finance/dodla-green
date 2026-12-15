// A master supplier's KYC (the prototype's mSupKyc + supKycParts; reference
// shot d14): contact, address, GSTIN, PAN, bank, registration; the sign-in
// reset (Admin); approve / reject / suspend / reactivate (Admin, Management);
// the KYC documents and the approval history; the sub-users (Admin and
// Management add and manage them, 16 Dec 2026).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DocThumb } from '@/components/doc-thumb';
import { AddUser, UserCard } from '@/components/team-cards';
import { Empty, fd, goBack, KVGrid, MCard, Timeline } from '@/components/staff/kit';
import { Back, Btn, BtnRow, Card, ErrorBox, Field, Loading, PageHead, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { notify } from '@/lib/notify';
import { can } from '@/lib/perm';
import { mobileText, type SupplierDetail, type SupplierStatus, type Team, type TeamUser } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

// What a decide role may do from each status (backend TRANSITIONS).
const ACTIONS: Record<SupplierStatus, { to: 'Active' | 'Rejected' | 'Suspended'; label: string; kind: 'good' | 'bad' }[]> = {
  Pending: [{ to: 'Active', label: 'Approve', kind: 'good' }, { to: 'Rejected', label: 'Reject', kind: 'bad' }],
  Active: [{ to: 'Suspended', label: 'Suspend', kind: 'bad' }],
  Suspended: [{ to: 'Active', label: 'Reactivate', kind: 'good' }],
  Rejected: [{ to: 'Active', label: 'Approve', kind: 'good' }],
};

const mono = (v: string | null | undefined, key: string) => <T key={key} mono w={500} size={14}>{v || '—'}</T>;

export default function SupplierKyc() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, token } = useSession();
  const { data: s, error, loading, reload, setData } = useLoad<SupplierDetail>(`/suppliers/${id}`);
  const team = useLoad<Team>(`/suppliers/${id}/team`);
  const [note, setNote] = useState(''), [pw, setPw] = useState('');
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [pwErr, setPwErr] = useState('');
  if (!s) return <Screen>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  const open = s.status === 'Pending' || s.status === 'Rejected';
  const actions = can(me, 'decide') ? ACTIONS[s.status] : [];
  const manage = can(me, 'decide') && s.status !== 'Rejected';
  const teamBase = `/suppliers/${s.id}/team`, teamActive = team.data?.users.filter(u => u.active).length ?? 0;
  const putUser = (u: TeamUser) => team.setData(d => d && { ...d, users: d.users.some(x => x.id === u.id) ? d.users.map(x => (x.id === u.id ? u : x)) : [...d.users, u] });

  async function decide(to: string) {
    if (!(s!.status === 'Pending' && to === 'Active') && !note.trim()) { setErr('Add a note. It is kept in the supplier’s history.'); return; }
    setBusy(to); setErr('');
    try {
      const x = await api<SupplierDetail>(`/suppliers/${s!.id}/status`, { body: { status: to, note: note.trim() }, token });
      const prev = s!.status;
      setData(x); setNote('');
      notify(`${x.name}: ${x.status === 'Active' ? (prev === 'Suspended' ? 'reactivated' : 'approved') : x.status === 'Suspended' ? 'suspended, past records unchanged' : 'registration rejected'}`);
      // approved from the KYC page: on to the supplier's page (mSupStat)
      if (x.status === 'Active' && (prev === 'Pending' || prev === 'Rejected')) router.replace(`/suppliers/${x.id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }
  async function resetPw() {
    if (pw.length < 8) { setPwErr('Use at least 8 characters.'); return; }
    setBusy('pw'); setPwErr('');
    try {
      await api(`/suppliers/${s!.id}/password`, { body: { password: pw }, token });
      setPw(''); notify('Password reset', `Share the new password with ${s!.contact || s!.name} directly. They are signed out on their other devices.`);
      reload();
    } catch (e) { setPwErr((e as Error).message); } finally { setBusy(''); }
  }

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Back label={open ? 'Back' : s.name} onPress={() => goBack(open ? '/approvals' : `/suppliers/${s.id}`)} />
      <PageHead title="KYC" sub={`${s.name} · ${s.code} · ${s.status}`} />
      <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14 }}>
        <KVGrid rows={[
          ['Contact', <T key="c" w={700} size={15}>{s.contact || '—'}{'\n'}{mobileText(s.mobile)}</T>],
          ['Address', [s.address, s.city, s.district, s.state].filter(Boolean).join(', ') || '—'],
          ['GSTIN', mono(s.gstin, 'g')],
          ['PAN', mono(s.pan, 'p')],
          ['Bank', <View key="b"><T w={700} size={15}>{s.bank.name || '—'}</T>{mono(`${s.bank.acctLast4 ? '••••' + s.bank.acctLast4 : ''} · ${s.bank.ifsc || ''}`, 'a')}</View>],
          ['Registered', `${fd(s.joinedAt.slice(0, 10))} · ${s.createdBy?.kind === 'staff' && s.createdBy.login ? 'by ' + s.createdBy.login : s.selfRegistered ? 'self' : 'by Dodla'}`],
          ['Approved', s.approvedBy ? `${fd(s.approvedBy.at.slice(0, 10))} · by ${s.approvedBy.login}` : '—'],
        ]} />
      </View>

      {can(me, 'master') && s.status !== 'Rejected' ? (
        <Card title="Sign-in">
          <T size={14} color={C.muted}>
            {s.canSignIn ? <>User ID <T mono size={13.5} color={C.ink}>{s.login || '—'}</T>. Forgot the password? Set a new one and share it with the supplier.</>
              : <>User ID <T mono size={13.5} color={C.ink}>{s.login || '—'}</T>. This supplier has no password yet. Set one so they can sign in.</>}
          </T>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Field value={pw} onChangeText={setPw} placeholder="New password" autoCapitalize="none" autoCorrect={false} accessibilityLabel="New password" /></View>
            <Btn small kind="plain" label="Reset password" busy={busy === 'pw'} disabled={!!busy} onPress={resetPw} />
          </View>
          <ErrorBox>{pwErr}</ErrorBox>
        </Card>
      ) : null}

      {actions.length ? (
        <Card title={s.status === 'Pending' ? 'Approve this registration?' : 'Change status'}>
          <Field label="Note" optional={s.status === 'Pending' ? 'required to reject' : 'required'} value={note} onChangeText={setNote}
            placeholder={s.status === 'Pending' ? 'e.g. GSTIN and bank proof checked' : 'Reason, kept in the history'} />
          <BtnRow>{actions.map(a => <Btn key={a.to} small kind={a.kind} label={a.label} busy={busy === a.to} disabled={!!busy} onPress={() => decide(a.to)} />)}</BtnRow>
          <ErrorBox>{err}</ErrorBox>
        </Card>
      ) : null}

      <Btn kind="ghost" label="Audit trail for this supplier" onPress={() => router.push({ pathname: '/account/audit', params: { supplierId: String(s.id) } })} />

      <MCard title="Sub-users" style={{ paddingBottom: 8 }}>
        <T size={13.5} color={C.muted}>{`Up to ${team.data?.max ?? 3} people the master supplier lets sign in for the business. Their entries show in this supplier's books, with their name. ${manage ? 'The main login and Dodla Admin or Management can add and manage them.' : 'The main login, Dodla Admin and Management manage them.'}`}</T>
        {!team.data ? null : team.data.users.length === 0 ? <Empty>None added.</Empty> : manage ? null : team.data.users.map(u => (
          <View key={u.id} style={{ paddingTop: 8, opacity: u.active ? 1 : 0.6 }}>
            <T w={700} size={15}>{u.name}{u.job ? <T size={13} color={C.muted}>  ·  {u.job}</T> : null}{u.active ? null : <T size={13} color={C.bad}>  ·  switched off</T>}</T>
            <T size={13} color={C.muted}>User ID <T mono size={13} color={C.ink}>{u.login}</T>{u.mobile ? ` · ${mobileText(u.mobile)}` : ''}{u.lastSeenAt ? ` · last used ${fd(u.lastSeenAt.slice(0, 10))}` : ' · not used yet'}</T>
          </View>
        ))}
      </MCard>
      {manage && team.data ? (
        <>
          {team.data.users.map(u => <UserCard key={u.id} u={u} base={teamBase} staff onChange={putUser} />)}
          {teamActive < team.data.max ? <AddUser base={teamBase} staff left={team.data.max - teamActive} onAdded={putUser} />
            : <T size={13.5} color={C.muted}>{`This master supplier has ${team.data.max} sub-users. Switch one off to add someone else.`}</T>}
        </>
      ) : null}

      <MCard title="KYC documents" style={{ paddingBottom: 12 }}>
        {s.documents === null ? <T size={13.5} color={C.muted}>Your role cannot see KYC documents.</T>
          : s.documents.length === 0 ? <T size={13.5} color={C.muted}>None uploaded</T>
          : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>{s.documents.map(d => <DocThumb key={d.id} doc={d} />)}</View>}
      </MCard>
      <MCard title="Approval history" style={{ paddingBottom: 4 }}>
        {s.history.length ? <Timeline items={s.history} /> : <Empty>No history yet.</Empty>}
      </MCard>
    </Screen>
  );
}
