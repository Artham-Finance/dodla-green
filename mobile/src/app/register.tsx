import { Screen } from '@/components/ui';
import { SupplierForm, toBody, type PickedDocs, type SupplierFormValues } from '@/components/supplier-form';
import { useSession } from '@/ctx';
import { api, upload } from '@/lib/api';
import type { DocType, SupplierDetail } from '@/lib/types';

// Self-registration. The server creates the supplier as "waiting for
// approval" and signs them in; the picked documents are uploaded next.
export default function Register() {
  const { adopt } = useSession();

  async function submit(v: SupplierFormValues, docs: PickedDocs) {
    const r = await api<{ token: string; supplier: SupplierDetail }>('/suppliers/register', { body: { ...toBody(v), device: 'phone' } });
    // A document that fails to upload is not fatal: Home lists the missing
    // ones and lets the supplier add them again.
    for (const [type, uri] of Object.entries(docs) as [DocType, string][]) {
      await upload(`/suppliers/${r.supplier.id}/documents?type=${encodeURIComponent(type)}`, uri, r.token).catch(() => {});
    }
    await adopt(r.token);
  }

  return (
    <Screen>
      <SupplierForm submitLabel="Submit for approval" onSubmit={submit}
        intro="Dodla checks your details and documents. You can start recording farmers and supplies once you are approved." />
    </Screen>
  );
}
