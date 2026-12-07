// 아래 탭 다섯 개(실존·환상·지도·기록·MY)의 레이아웃입니다.

import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useArrivalSync } from '@/features/arrival-alert';
import {
  useColors,
  BookOpen,
  Landmark,
  Map,
  Sparkles,
  UserRound,
  type LucideIcon,
} from '@/shared/ui';

/** 탭 아이콘 함수를 만드는 함수. 탭이 알려 주는 색(고른 탭·아닌 탭)과 크기를 그대로 씁니다. */
function icon(Icon: LucideIcon) {
  return function TabBarIcon({ color, size }: { color: ColorValue; size: number }) {
    // 탭이 정한 색·크기를 아이콘에 그대로 주고, 선 굵기는 앱 전체 아이콘과 같게 둡니다.
    return <Icon color={color} size={size} strokeWidth={1.75} />;
  };
}

export const TabsLayout = () => {
  const colors = useColors();
  // 로그인한 사람만 탭 화면에 오므로, 여기서 도착 알림 지역을 인증 목록에 맞춥니다.
  useArrivalSync();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // 고른 탭은 작은 글자에도 대비가 되는 brandText, 아닌 탭은 muted로 보입니다.
        tabBarActiveTintColor: colors.brandText,
        tabBarInactiveTintColor: colors.muted,
        // 탭 바 바탕과 위쪽 경계선을 테마색으로 맞춥니다.
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        // name은 src/app/(tabs)/ 안의 파일 이름과 같아야 합니다(index가 첫 화면).
        name="index"
        options={{ title: '실존', tabBarIcon: icon(Landmark), tabBarButtonTestID: 'tab-real' }}
      />
      <Tabs.Screen
        // 환상 탭은 고르면 보라색 계열로 바뀝니다.
        name="fantasy"
        options={{
          title: '환상',
          tabBarIcon: icon(Sparkles),
          tabBarActiveTintColor: colors.fantasyText,
          tabBarButtonTestID: 'tab-fantasy',
        }}
      />
      <Tabs.Screen
        name="map"
        options={{ title: '지도', tabBarIcon: icon(Map), tabBarButtonTestID: 'tab-map' }}
      />
      <Tabs.Screen
        name="records"
        options={{ title: '기록', tabBarIcon: icon(BookOpen), tabBarButtonTestID: 'tab-records' }}
      />
      <Tabs.Screen
        name="my"
        options={{ title: 'MY', tabBarIcon: icon(UserRound), tabBarButtonTestID: 'tab-my' }}
      />
    </Tabs>
  );
};
