import type { Trip } from '@/shared/api';
import { AppIcon, ListRow, Route } from '@/shared/ui';
import { formatTripDates } from '../model/format';

/** 여행 목록의 한 줄. 기간과 들를 곳 수를 부제목으로 보여 줍니다. */
export const TripRow = ({ trip, onPress }: { trip: Trip; onPress: () => void }) => (
  <ListRow
    testID={`trip-row-${trip.id}`}
    title={trip.title}
    subtitle={`${formatTripDates(trip)} · ${trip.stops.length}곳`}
    icon={<AppIcon icon={Route} size={22} color="brandText" strokeWidth={1.75} />}
    chevron
    onPress={onPress}
  />
);
