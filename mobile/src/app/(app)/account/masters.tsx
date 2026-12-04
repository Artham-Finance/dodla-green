// Admin: the lists used across the app (the prototype's mMasters; reference
// shot d17). Rename changes the name everywhere, past records included.
// Turning an entry off hides it from new entries; past records keep it.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Check, goBack, LinkBtn } from '@/components/staff/kit';
import { Back, Btn, Card, ErrorBox, Loading, Note, PageHead, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { can } from '@/lib/perm';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type Item = { id: string | number; name: string; active: boolean };
interface ListDef { title: string; path: string; nameKey: 'en' | 'label'; items: (m: Masters) => Item[]; placeholder: string }
const LISTS: ListDef[] = [
  { title: 'Raw materials', path: '/masters/materials', nameKey: 'en', placeholder: 'Add new', items: m => m.materials.map(x => ({ id: x.id, name: x.en, active: x.active })) },
  { title: 'Master supplier expense categories', path: '/masters/categories/supplier', nameKey: 'en', placeholder: 'Add new', items: m => m.supplierCategories.map(x => ({ id: x.id, name: x.en, active: x.active })) },
  { title: 'Farmer expense categories', path: '/masters/categories/farm', nameKey: 'en', placeholder: 'Add new', items: m => m.farmCategories.map(x => ({ id: x.id, name: x.en, active: x.active })) },
  { title: 'Dodla bank accounts', path: '/masters/bank-accounts', nameKey: 'label', placeholder: 'e.g. SBI Current ••••1234', items: m => (m.bankAccounts ?? []).map(x => ({ id: x.id, name: x.label, active: x.active })) },
];

export default function MasterLists() {
  const { me } = useSession();
  const { data, error, loading, reload } = useLoad<Masters>(can(me, 'master') ? '/masters' : null);
  if (!can(me, 'master')) return <Screen><Note tone="bad" title="Admin only">Only an Admin changes the master lists.</Note></Screen>;
  return (
    <Screen onRefresh={reload} refreshing={loading && !!data} gap={14}>
      <Back label="Settings" onPress={() => goBack('/account')} />
      <PageHead title="Masters" sub="Lists used across the app. Rename changes the name everywhere, past records included. Turning a category off hides it from new entries; past records keep it." />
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
  const add = async () => { if (await run(() => api(def.path, { body: { [def.nameKey]: adding }, token }))) setAdding(''); };
  const patch = (id: Item['id'], body: object) => run(() => api(`${def.path}/${id}`, { method: 'PATCH', body, token }));
  return (
    <Card title={def.title} style={{ gap: 0 }}>
      <View style={{ marginTop: 10 }}>
        {items.length === 0 ? <T size={13.5} color={C.muted} style={s.row}>Nothing added yet.</T> : items.map(it => (
          <Row key={String(it.id)} item={it} busy={busy} onToggle={v => patch(it.id, { active: v })} onRename={n => patch(it.id, { [def.nameKey]: n })} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 }}>
        <TextInput value={adding} onChangeText={setAdding} placeholder={def.placeholder} placeholderTextColor={C.muted} style={[s.inp, { flex: 1 }]} accessibilityLabel={`New ${def.title}`} />
        <Btn small kind="plain" label="Add" onPress={add} busy={busy} disabled={!adding.trim()} />
      </View>
      <ErrorBox>{err}</ErrorBox>
    </Card>
  );
}

function Row({ item, busy, onToggle, onRename }: { item: Item; busy: boolean; onToggle: (v: boolean) => void; onRename: (n: string) => Promise<boolean> }) {
  const [edit, setEdit] = useState<string | null>(null);
  if (edit !== null) {
    return (
      <View style={[s.row, { gap: 8 }]}>
        <TextInput value={edit} onChangeText={setEdit} autoFocus style={[s.inp, { flex: 1 }]} accessibilityLabel={`New name for ${item.name}`} />
        <Btn small label="Save" busy={busy} disabled={!edit.trim()} onPress={async () => { if (await onRename(edit)) setEdit(null); }} />
        <Btn small kind="plain" label="Cancel" onPress={() => setEdit(null)} />
      </View>
    );
  }
  return (
    <View style={s.row}>
      <T size={15.5} color={item.active ? C.ink : C.muted} style={{ flex: 1 }}>{item.name}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <LinkBtn label="Rename" onPress={() => setEdit(item.name)} />
        <Check value={item.active} disabled={busy} onChange={onToggle} label={`Show ${item.name}`} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderTopWidth: 1, borderColor: C.line },
  inp: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, fontSize: 16, color: C.ink, minHeight: 46, fontFamily: 'NotoSans_400Regular' },
});
