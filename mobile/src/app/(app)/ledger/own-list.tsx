import { router } from 'expo-router';
import { Back, PageHead, Screen } from '@/components/ui';

// TODO(design parity): placeholder, being built to match the prototype.
export default function Placeholder() {
  return <Screen><Back onPress={() => router.back()} /><PageHead title="…" /></Screen>;
}
