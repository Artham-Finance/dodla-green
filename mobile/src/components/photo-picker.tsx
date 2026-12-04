// A document slot in the prototype's .photo style (dashed box, camera tile,
// title and a small line; green once a picture is in). Used on Home (KYC
// documents while waiting for approval) and in the registration form.
import { PhotoField } from '@/components/sup/parts';
import { useI18n } from '@/lib/i18n';

export { pickPhoto } from '@/components/sup/pick';

export function PhotoSlot({ title, sub, uri, done, onPicked, busy }: { title: string; sub?: string; uri?: string | null; done?: boolean; onPicked: (uri: string) => void; busy?: boolean }) {
  const { t } = useI18n();
  return <PhotoField title={title} sub={sub ?? t('Photo or scan')} uri={uri} done={done} onPicked={onPicked} busy={busy} />;
}
