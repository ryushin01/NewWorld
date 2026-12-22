import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { TamaguiProvider } from 'tamagui';
import { tamaguiConfig } from '~/tamagui.config';
import { useTrips } from '@/entities/trip';
import { TripsPage } from './trips-page';

// FlashList는 ESM으로만 배포되어 Jest에서 읽지 못하므로 같은 속성을 받는 FlatList로 대신합니다(당김을 걸 testID를 붙임).
jest.mock('@shopify/flash-list', () => {
  const { FlatList } = jest.requireActual('react-native');
  return { FlashList: (props: object) => <FlatList testID="trips-list" {...props} /> };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('@/entities/trip', () => ({ TripRow: () => null, useTrips: jest.fn() }));

const show = (refetch: jest.Mock) => {
  jest.mocked(useTrips).mockReturnValue({ data: [], isPending: false, refetch } as never);
  return render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <TripsPage />
    </TamaguiProvider>,
  );
};

it('제목 줄의 새로 고침 버튼이 여정 목록을 다시 불러옵니다', async () => {
  const refetch = jest.fn().mockResolvedValue({ isError: false, error: null });
  await show(refetch);
  await fireEvent.press(screen.getByRole('button', { name: '새로 고침' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});

it('목록을 아래로 당기면 여정 목록을 다시 불러옵니다', async () => {
  const refetch = jest.fn().mockResolvedValue({ isError: false, error: null });
  await show(refetch);
  await act(async () => fireEvent(screen.getByTestId('trips-list'), 'refresh'));
  expect(refetch).toHaveBeenCalledTimes(1);
});
