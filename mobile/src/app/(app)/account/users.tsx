import { useState } from 'react';
import { notify } from '@/lib/notify';
import {Switch, Text, View} from 'react-native';

import { Btn, Card, Chips, ErrorBox, Field, Loading, Muted, Note, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { can } from '@/lib/perm';
import { ROLE_LABEL, type Role, type StaffUser } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

const ROLES = (['admin', 'management', 'accounts'] as Role[]).map(r => ({ value: r, label: ROLE_LABEL[r] }));

// Admin: Dodla staff accounts (web app Settings → Users).
export default function Users() {
  const { me, token } = useSession();
  const { data, error, loading, reload, setData } = useLoad<StaffUser[]>(can(me, 'master') ? '/users' : null);
  const [err, setErr] = useState('');
  if (!can(me, 'master')) return <Screen><Note tone="bad" title="Admin only">Only an Admin manages Dodla users.</Note></Screen>;

  const patch = async (u: StaffUser, body: Partial<StaffUser>) => {
    setErr('');
    try { const nu = await api<StaffUser>(`/users/${u.id}`, { method: 'PATCH', body, token }); setData(list => list!.map(x => (x.id === nu.id ? nu : x))); }
    catch (e) { setErr((e as Error).message); }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Muted>Only an Admin creates Dodla staff accounts. Master suppliers register themselves and are approved under Suppliers.</Muted>
      <ErrorBox>{error || err}</ErrorBox>
      {!data ? <Loading /> : data.map(u => <UserCard key={u.id} u={u} self={u.id === me!.id} onPatch={b => patch(u, b)} />)}
      <AddUser onAdded={u => setData(list => [...(list ?? []), u])} />
    </Screen>
  );
}

function UserCard({ u, self, onPatch }: { u: StaffUser; self: boolean; onPatch: (b: Partial<StaffUser>) => void }) {
  const c = usePalette();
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
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{u.name}{self ? '  (you)' : ''}</Text>
          <Muted small>{u.login}</Muted>
        </View>
        <Text style={{ color: u.active ? c.good : c.muted, fontWeight: '600' }}>{u.active ? 'Active' : 'Inactive'}</Text>
        <Switch value={u.active} disabled={self} onValueChange={v => onPatch({ active: v })} accessibilityLabel={`${u.name} active`} />
      </View>
      <Chips options={ROLES} value={u.role} onChange={r => (self && r !== 'admin' ? notify('Not allowed', 'You cannot remove your own Admin role.') : onPatch({ role: r }))} />
      {open ? (
        <View style={{ gap: 8 }}>
          <Field label="New password" hint="at least 8 characters" value={pw} onChangeText={setPw} autoCapitalize="none" autoCorrect={false} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Btn small label="Set" onPress={reset} busy={busy} disabled={pw.length < 8} /></View>
            <View style={{ flex: 1 }}><Btn small kind="ghost" label="Cancel" onPress={() => { setOpen(false); setPw(''); }} /></View>
          </View>
          <ErrorBox>{err}</ErrorBox>
        </View>
      ) : <Btn small kind="ghost" label="Reset password" onPress={() => setOpen(true)} />}
    </Card>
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
    <Card title="Add a user">
      <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="User ID" value={login} onChangeText={t => setLogin(t.toLowerCase())} autoCapitalize="none" autoCorrect={false} />
      <Chips label="Role" options={ROLES} value={role} onChange={setRole} />
      <Field label="Temporary password" hint="at least 8 characters" value={pw} onChangeText={setPw} autoCapitalize="none" autoCorrect={false} />
      <ErrorBox>{err}</ErrorBox>
      <Btn label="Add user" onPress={add} busy={busy} disabled={!name.trim() || !login.trim() || pw.length < 8} />
    </Card>
  );
}
