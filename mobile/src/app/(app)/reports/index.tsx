// Reports on a phone (the prototype's mReportsM; reference shot d03): four
// reports only (client, 28 Nov).
import { router, type Href } from 'expo-router';

import { MCard, Mic, MRow } from '@/components/staff/kit';
import { PageHead, Screen } from '@/components/ui';
import type { IconName } from '@/constants/icons';

const R: [Href, IconName, string][] = [
  ['/reports/suppliers', 'users', 'Master suppliers'],
  ['/reports/funds', 'cash', 'Funds position'],
  ['/reports/supply', 'box', 'Supply by month'],
  ['/reports/invoices', 'fileinv', 'Supplies and invoices'],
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
