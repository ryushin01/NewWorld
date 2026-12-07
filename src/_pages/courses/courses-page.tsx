import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';
import { View, YStack } from 'tamagui';
import { COURSES, findDestination } from '@/entities/destination';
import { KindIcon } from '@/entities/place';
import { AppText, Button, Divider, Header, ListRow } from '@/shared/ui';

/** 추천 코스 화면. 코스마다 들를 곳 목록과 "이 코스로 여정 만들기" 버튼이 있습니다. */
export const CoursesPage = () => {
  const router = useRouter();
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="전설의 현장 코스" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* 코스마다 소개, 들를 곳 목록, 여정 만들기 버튼을 한 묶음으로 그립니다. */}
        {COURSES.map((course, index) => (
          <YStack key={course.id}>
            {/* 코스 사이를 두꺼운 띠로 구분합니다. */}
            {index > 0 ? <View height={8} backgroundColor="surfaceMuted" /> : null}
            <YStack padding={20} gap={6}>
              <AppText size="title" accessibilityRole="header">
                {course.title}
              </AppText>
              <AppText tone="muted">{course.summary}</AppText>
            </YStack>
            {/* 코스의 들를 곳을 순서대로 줄로 보여 줍니다. */}
            {course.stops.map((id, stop) => {
              const destination = findDestination(id);
              // 카탈로그에 없는 id는 건너뜁니다.
              if (!destination) return null;
              return (
                <YStack key={id}>
                  {stop > 0 ? <Divider inset={58} /> : null}
                  <ListRow
                    testID={`course-${course.id}-${id}`}
                    title={`${stop + 1}. ${destination.name}`}
                    subtitle={destination.location}
                    icon={<KindIcon kind={destination.realm} />}
                    chevron
                    onPress={() => router.push(`/destination/${id}`)}
                  />
                </YStack>
              );
            })}
            <View padding={20}>
              <Button
                testID={`course-plan-${course.id}`}
                variant="outline"
                label="이 코스로 여정 만들기"
                // 코스 id를 넘겨 새 여정 폼을 코스 내용으로 채웁니다.
                onPress={() => router.push(`/trip/new?course=${course.id}`)}
              />
            </View>
          </YStack>
        ))}
      </ScrollView>
    </View>
  );
};
