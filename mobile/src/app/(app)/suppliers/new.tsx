import { router } from 'expo-router';
import { Alert } from 'react-native';
import { Note, Screen } from '@/components/ui';
import { SupplierForm, toBody, type PickedDocs, type SupplierFormValues } from '@/components/supplier-form';
import { useSession } from '@/ctx';
import { api, upload } from '@/lib/api';
import { can } from '@/lib/perm';
import type { DocType, SupplierDetail } from '@/lib/types';

// Dodla registers a supplier directly: approved at once (web app rule).
export default function NewSupplier() {
  const { me, token } = useSession();
  if (!can(me, 'decide')) return <Screen><Note tone="bad" title="Not allowed">Your role cannot register suppliers.</Note></Screen>;

  async function submit(v: SupplierFormValues, docs: PickedDocs) {
    const s = await api<SupplierDetail>('/suppliers', { body: toBody(v), token });
    const failed: string[] = [];
    for (const [type, uri] of Object.entries(docs) as [DocType, string][]) {
      try { await upload(`/suppliers/${s.id}/documents?type=${encodeURIComponent(type)}`, uri, token!); } catch { failed.push(type); }
    }
    Alert.alert(`${s.name} registered`, `Approved as ${s.code}. Sign-in ID: ${s.login}.${failed.length ? `\n\nNot uploaded: ${failed.join(', ')}. Add them from the supplier page.` : ''}`);
    router.replace(`/suppliers/${s.id}`);
  }
  return <Screen><SupplierForm submitLabel="Register and approve" onSubmit={submit} intro="Suppliers registered by Dodla are approved at once." /></Screen>;
}
