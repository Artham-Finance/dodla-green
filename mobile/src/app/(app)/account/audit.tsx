// Dodla staff: the audit trail, every master supplier (or one, from its page).
import { useLocalSearchParams } from 'expo-router';

import { AuditList } from '@/components/audit-list';
import { goBack } from '@/components/staff/kit';
import { Back, PageHead, Screen } from '@/components/ui';

export default function StaffAudit() {
  const { supplierId } = useLocalSearchParams<{ supplierId?: string }>();
  return (
    <Screen>
      <Back onPress={() => goBack(supplierId ? `/suppliers/${supplierId}/kyc` : '/account')} />
      <PageHead title="Audit trail" sub="Who created, changed, approved or signed in, and when, person by person." />
      <AuditList staff supplierId={supplierId} />
    </Screen>
  );
}
