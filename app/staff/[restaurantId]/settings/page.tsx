import { OwnerSettingsScreen } from '../../../components/OwnerSettings';

export default async function RestaurantSettingsPage({ params }: { params: Promise<{ restaurantId: string }> }) {
  const { restaurantId } = await params;
  return <OwnerSettingsScreen restaurantId={restaurantId} />;
}
