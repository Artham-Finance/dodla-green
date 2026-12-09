// Reports on a phone (the prototype's mReportsM; reference shot d03).
// 9 Dec 2026 (client): Dodla tracks funds sent, advances to farmers, farmer
// repayments and purchases from farmers, so the invoice reports became
// Procurement by month and Bought from farmers.
import { router, type Href } from 'expo-router';

import { MCard, Mic, MRow } from '@/components/staff/kit';
import { PageHead, Screen } from '@/components/ui';
import type { IconName } from '@/constants/icons';

const R: [Href, IconName, string][] = [
  ['/reports/suppliers', 'users', 'Master suppliers'],
  ['/reports/funds', 'cash', 'Funds position'],
  ['/reports/supply', 'box', 'Procurement by month'],
  ['/reports/purchases', 'plant', 'Bought from farmers'],
];

export default function Reports() {
  return (
    <Screen>
      <PageHead title="Reports" />
      <MCard>
        {R.map(([href, icon, label], k) => (
          <MRow key={label} first={k === 0} left={<Mic name={icon} />} title={label} onPress={() => router.push(href)} />
        ))}
      </MCard>
    </Screen>
  );
}
