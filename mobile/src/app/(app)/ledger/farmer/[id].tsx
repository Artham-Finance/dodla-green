import { useLocalSearchParams } from 'expo-router';
import { FarmerView } from '@/components/farmer-view';
import { useSession } from '@/ctx';

export default function FarmerScreen() {
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FarmerView id={id} canEdit={me?.status === 'Active'} />;
}
