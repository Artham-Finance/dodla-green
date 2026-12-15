// The main login's audit trail: everything done in the business, by you, your
// sub-users and Dodla, with each person's user ID and the time.
import { router } from 'expo-router';

import { AuditList } from '@/components/audit-list';
import { Back, Note, PageHead, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { useI18n } from '@/lib/i18n';

export default function TeamAudit() {
  const { me } = useSession();
  const { t } = useI18n();
  const owner = me?.kind === 'supplier' && me.owner !== false;
  return (
    <Screen>
      <Back onPress={() => router.back()} />
      <PageHead title={t('Audit trail')} sub={t('Who created, changed or signed in, and when: you, your team and Dodla.')} />
      {owner ? <AuditList /> : <Note tone="bad">{t('Only the main login can see the audit trail.')}</Note>}
    </Screen>
  );
}
