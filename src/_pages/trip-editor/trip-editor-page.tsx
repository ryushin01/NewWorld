import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'tamagui';
import { findCourse } from '@/entities/destination';
import { useTrip } from '@/entities/trip';
import { TripForm } from '@/features/trip-editor';
import { toErrorMessage } from '@/shared/lib';
import { Header, LoadingView, MessageView } from '@/shared/ui';

/** 새 여정 화면. 코스에서 왔으면(?course=…) 코스 이름과 여행지로 채워 시작합니다. */
export const TripNewPage = () => {
  const router = useRouter();
  const { course: courseId } = useLocalSearchParams<{ course?: string }>();
  // 코스가 없거나 잘못된 id면 빈 폼으로 시작합니다.
  const course = courseId ? findCourse(courseId) : undefined;
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="새 여정" />
      <TripForm
        // 코스에서 왔으면 코스 이름과 들를 곳으로 폼을 미리 채웁니다.
        initialTitle={course?.title}
        initialStops={course?.stops}
        // replace는 지금 화면(폼)을 기록에서 지우고 바꿔, 뒤로 가기로 폼에 돌아오지 않게 합니다.
        onSaved={(trip) => router.replace(`/trip/${trip.id}`)}
      />
    </View>
  );
};

export const TripEditPage = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useTrip(id);
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="여정 수정" />
      {/* 여정을 불러오면 수정 폼을, 불러오는 중이면 돌림표를, 아니면 오류·없음 안내를 보여 줍니다. */}
      {trip.data ? (
        <TripForm trip={trip.data} onSaved={() => router.back()} />
      ) : trip.isPending ? (
        <LoadingView />
      ) : (
        <MessageView
          message={trip.isError ? toErrorMessage(trip.error) : '여정을 찾을 수 없습니다.'}
        />
      )}
    </View>
  );
};
