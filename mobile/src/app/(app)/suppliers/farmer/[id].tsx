import { useLocalSearchParams } from 'expo-router';
import { FarmerView } from '@/components/farmer-view';

// Dodla staff see a farmer's statement read only (web app staff farmer sheet).
export default function StaffFarmer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FarmerView id={id} canEdit={false} />;
}
