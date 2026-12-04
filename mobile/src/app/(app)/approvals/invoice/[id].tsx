// One invoice as a page (for links to an invoice). In the app an invoice
// normally opens as a sheet (components/staff/invoice-sheet.tsx); this page
// shows the same details and review form.
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { InvoiceBody, invPill } from '@/components/staff/invoice-sheet';
import { fd, goBack } from '@/components/staff/kit';
import { Back, ErrorBox, Loading, PageHead, Screen } from '@/components/ui';
import type { InvoiceDetail } from '@/lib/books';
import { useLoad } from '@/lib/use-load';

export default function InvoiceReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: i, error, reload } = useLoad<InvoiceDetail>(`/invoices/${id}`);
  return (
    <Screen>
      <Back onPress={() => goBack('/approvals')} />
      {i ? (
        <>
          <PageHead title={i.invNo} sub={`${i.supplier} · ${fd(i.date)}`} right={<View style={{ marginTop: 6 }}>{invPill(i.status)}</View>} />
          <InvoiceBody key={i.status} i={i} onDone={reload} />
        </>
      ) : error ? <ErrorBox>{error}</ErrorBox> : <Loading />}
    </Screen>
  );
}
