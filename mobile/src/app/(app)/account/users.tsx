// Admin: Dodla staff accounts (the prototype's mUsers; reference shot d16).
// One card per user: User ID, role, status, Reset password and Deactivate;
// then "Add a Dodla user".
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { goBack, Pill } from '@/components/staff/kit';
import { Back, Btn, BtnRow, Card, Chips, ErrorBox, Field, Loading, Note, PageHead, Screen, Select, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { notify } from '@/lib/notify';
import { can } from '@/lib/perm';
import { ROLE_LABEL, type Role, type StaffUser } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const ROLES = (['admin', 'management', 'accounts'] as Role[]).map(r => ({ value: r, label: ROLE_LABEL[r] }));

export default function Users() {
  const { me, token } = useSession();
  const { data, error, loading, reload, setData } = useLoad<StaffUser[]>(can(me, 'master') ? '/users' : null);
  const [err, setErr] = useState('');
  if (!can(me, 'master')) return <Screen><Note tone="bad" title="Admin only">Only an Admin manages Dodla users.</Note></Screen>;

  const patch = async (u: StaffUser, body: Partial<StaffUser>) => {
    setErr('');
    try {
      const nu = await api<StaffUser>(`/users/${u.id}`, { method: 'PATCH', body, token });
      setData(list => list!.map(x => (x.id === nu.id ? nu : x)));
      notify(body.active === undefined ? `${nu.name} is now ${ROLE_LABEL[nu.role]}` : `${nu.name} ${nu.active ? 'reactivated' : 'deactivated'}`);
    } catch (e) { setErr((e as Error).message); }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data} gap={14}>
      <Back label="Settings" onPress={() => goBack('/account')} />
      <PageHead title="Dodla users" sub="Only an Admin creates Dodla staff accounts. Master suppliers register themselves and are approved under Master suppliers." />
      <ErrorBox>{error || err}</ErrorBox>
      {!data ? <Loading /> : data.map(u => <UserCard key={u.id} u={u} self={u.id === me!.id} onPatch={b => patch(u, b)} />)}
      <AddUser onAdded={u => setData(list => [...(list ?? []), u])} />
    </Screen>
  );
}

function Line({ k, children }: { k: string; children: ReactNode }) {
  return (
    <View style={s.line}>
      <T w={600} size={13.5} color={C.muted}>{k}</T>
      <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{children}</View>
    </View>
  );
}

function UserCard({ u, self, onPatch }: { u: StaffUser; self: boolean; onPatch: (b: Partial<StaffUser>) => void }) {
  const { token } = useSession();
  const [pw, setPw] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const reset = async () => {
    setBusy(true); setErr('');
    try { await api(`/users/${u.id}/password`, { body: { password: pw }, token }); setPw(''); setOpen(false); notify('Password reset', `Share it with ${u.name} directly.${self ? '' : ' They are signed out on their devices.'}`); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <View style={s.card}>
      <T size={16} style={s.name}>{u.name}{self ? '  (you)' : ''}</T>
      <Line k="User ID"><T mono size={14}>{u.login}</T></Line>
      <Line k="Role">
        <View style={{ width: 170 }}>
          <Select compact value={u.role} options={ROLES} onChange={r => (self && r !== 'admin' ? notify('Not allowed', 'You cannot remove your own Admin role.') : r !== u.role && onPatch({ role: r }))} />
        </View>
      </Line>
      <Line k="Status"><Pill status={u.active ? 'Active' : 'Inactive'} /></Line>
      <BtnRow>
        <Btn small kind="plain" label="Reset password" onPress={() => setOpen(o => !o)} />
        {self ? null : <Btn small kind={u.active ? 'bad' : 'plain'} label={u.active ? 'Deactivate' : 'Reactivate'} onPress={() => onPatch({ active: !u.active })} />}
      </BtnRow>
      {open ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Field value={pw} onChangeText={setPw} placeholder="New password" autoCapitalize="none" autoCorrect={false} accessibilityLabel="New password" /></View>
          <Btn small label="Set" onPress={reset} busy={busy} disabled={pw.length < 8} />
        </View>
      ) : null}
      <ErrorBox>{err}</ErrorBox>
    </View>
  );
}

function AddUser({ onAdded }: { onAdded: (u: StaffUser) => void }) {
  const { token } = useSession();
  const [name, setName] = useState(''); const [login, setLogin] = useState('');
  const [role, setRole] = useState<Role>('management'); const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const add = async () => {
    setBusy(true); setErr('');
    try {
      const u = await api<StaffUser>('/users', { body: { name, login, role, password: pw }, token });
      onAdded(u); setName(''); setLogin(''); setPw('');
      notify(`${u.name} added`, `Sign-in ID ${u.login} as ${ROLE_LABEL[u.role]}. Share the temporary password with them directly.`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Card title="Add a Dodla user" style={{ gap: 12 }}>
      <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="User ID" value={login} onChangeText={t => setLogin(t.toLowerCase())} autoCapitalize="none" autoCorrect={false} />
      <Field label="Temporary password" value={pw} onChangeText={setPw} autoCapitalize="none" autoCorrect={false} placeholder="At least 8 characters" />
      <Chips label="Role" options={ROLES} value={role} onChange={setRole} />
      <T size={13} color={C.muted}>Admin: everything. Management: approves suppliers, expenses and invoices. Accounts: sends funds and settlement payments.</T>
      <ErrorBox>{err}</ErrorBox>
      <Btn label="Add user" onPress={add} busy={busy} disabled={!name.trim() || !login.trim() || pw.length < 8} />
    </Card>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  name: { paddingBottom: 10, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: C.line },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
