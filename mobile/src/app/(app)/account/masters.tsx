import { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';

import { Btn, Card, ErrorBox, Loading, Muted, Note, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { can } from '@/lib/perm';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

// Admin: the lists used across the app (web app Settings → Masters).
// Renaming changes the name everywhere, past records included. Turning an
// entry off hides it from new entries; past records keep it.
type Item = { id: string | number; name: string; active: boolean };
interface ListDef { title: string; path: string; addPath: string; nameKey: 'en' | 'label'; items: (m: Masters) => Item[]; placeholder: string }
const LISTS: ListDef[] = [
  { title: 'Raw materials', path: '/masters/materials', addPath: '/masters/materials', nameKey: 'en', placeholder: 'e.g. Coleus Leaf', items: m => m.materials.map(x => ({ id: x.id, name: x.en, active: x.active })) },
  { title: 'Farmer expense categories', path: '/masters/categories/farm', addPath: '/masters/categories/farm', nameKey: 'en', placeholder: 'e.g. Drip irrigation', items: m => m.farmCategories.map(x => ({ id: x.id, name: x.en, active: x.active })) },
  { title: 'Master supplier expense categories', path: '/masters/categories/supplier', addPath: '/masters/categories/supplier', nameKey: 'en', placeholder: 'e.g. Weighbridge', items: m => m.supplierCategories.map(x => ({ id: x.id, name: x.en, active: x.active })) },
  { title: 'Dodla bank accounts', path: '/masters/bank-accounts', addPath: '/masters/bank-accounts', nameKey: 'label', placeholder: 'e.g. SBI Current ••••1234', items: m => (m.bankAccounts ?? []).map(x => ({ id: x.id, name: x.label, active: x.active })) },
];

export default function MasterLists() {
  const { me } = useSession();
  const { data, error, loading, reload } = useLoad<Masters>(can(me, 'master') ? '/masters' : null);
  if (!can(me, 'master')) return <Screen><Note tone="bad" title="Admin only">Only an Admin changes the master lists.</Note></Screen>;
  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Muted>Renaming changes the name everywhere, past records included. Turning an entry off hides it from new entries; past records keep it.</Muted>
      <ErrorBox>{error}</ErrorBox>
      {!data ? <Loading /> : LISTS.map(l => <ListCard key={l.path} def={l} items={l.items(data)} onChanged={reload} />)}
    </Screen>
  );
}

function ListCard({ def, items, onChanged }: { def: ListDef; items: Item[]; onChanged: () => void }) {
  const { token } = useSession();
  const [adding, setAdding] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setErr(''); setBusy(true);
    try { await fn(); onChanged(); return true; } catch (e) { setErr((e as Error).message); return false; } finally { setBusy(false); }
  };
  const add = async () => { if (await run(() => api(def.addPath, { body: { [def.nameKey]: adding }, token }))) setAdding(''); };
  const patch = (id: Item['id'], body: object) => run(() => api(`${def.path}/${id}`, { method: 'PATCH', body, token }));
  return (
    <Card title={def.title}>
      {items.length === 0 ? <Muted small>Nothing added yet.</Muted> : items.map(it => (
        <Row key={String(it.id)} item={it} busy={busy} onToggle={v => patch(it.id, { active: v })} onRename={n => patch(it.id, { [def.nameKey]: n })} />
      ))}
      <AddRow value={adding} onChange={setAdding} placeholder={def.placeholder} onAdd={add} busy={busy} />
      <ErrorBox>{err}</ErrorBox>
    </Card>
  );
}

function Row({ item, busy, onToggle, onRename }: { item: Item; busy: boolean; onToggle: (v: boolean) => void; onRename: (n: string) => Promise<boolean> }) {
  const c = usePalette();
  const [edit, setEdit] = useState<string | null>(null);
  if (edit !== null) {
    return (
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput value={edit} onChangeText={setEdit} autoFocus style={{ flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 8, color: c.ink, backgroundColor: c.card }} accessibilityLabel={`Rename ${item.name}`} />
        <Btn small label="Save" busy={busy} disabled={!edit.trim()} onPress={async () => { if (await onRename(edit)) setEdit(null); }} />
        <Btn small kind="ghost" label="Cancel" onPress={() => setEdit(null)} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
      <Pressable style={{ flex: 1 }} onPress={() => setEdit(item.name)} accessibilityRole="button" accessibilityHint="Rename">
        <Text style={{ color: item.active ? c.ink : c.muted, textDecorationLine: item.active ? 'none' : 'line-through' }}>{item.name}  <Text style={{ color: c.accent }}>✎</Text></Text>
      </Pressable>
      <Switch value={item.active} disabled={busy} onValueChange={onToggle} accessibilityLabel={`${item.name} in use`} />
    </View>
  );
}

function AddRow({ value, onChange, placeholder, onAdd, busy }: { value: string; onChange: (s: string) => void; placeholder: string; onAdd: () => void; busy: boolean }) {
  const c = usePalette();
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted}
        style={{ flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 8, color: c.ink, backgroundColor: c.card }} accessibilityLabel="New entry" />
      <Btn small label="Add" onPress={onAdd} busy={busy} disabled={!value.trim()} />
    </View>
  );
}
