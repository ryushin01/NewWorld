import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { AccessibilityInfo, ScrollView } from 'react-native';
import { toast } from 'sonner-native';
import { TamaguiProvider } from 'tamagui';
import { tamaguiConfig } from '~/tamagui.config';
import { pullToRefresh, RefreshButton } from './refresh';
import { useRefresh } from './use-refresh';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation();

beforeEach(() => {
  announce.mockClear();
  jest.mocked(toast.error).mockClear();
});

/** 화면처럼 훅·당김·버튼을 한데 묶은 작은 화면입니다. */
const Screen = ({ refetch }: { refetch: () => Promise<{ isError: boolean; error: unknown }> }) => {
  const refresh = useRefresh({ refetch });
  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <RefreshButton {...refresh} />
      <ScrollView testID="scroll" refreshControl={pullToRefresh(refresh)} />
    </TamaguiProvider>
  );
};

/** 테스트가 원하는 때에 끝낼 수 있는 refetch입니다. */
const deferred = () => {
  let finish: (result: { isError: boolean; error: unknown }) => void = () => undefined;
  const refetch = jest.fn(
    () => new Promise<{ isError: boolean; error: unknown }>((resolve) => (finish = resolve)),
  );
  return { refetch, finish: (result = { isError: false, error: null }) => finish(result) };
};

describe('useRefresh', () => {
  it('넘긴 조회를 모두 다시 불러오고, 뺀 조회(false)는 건너뜁니다', async () => {
    const first = jest.fn().mockResolvedValue({ isError: false, error: null });
    const second = jest.fn().mockResolvedValue({ isError: false, error: null });
    const { result } = await renderHook(() =>
      useRefresh({ refetch: first }, false, { refetch: second }),
    );
    await act(() => result.current.refresh());
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(result.current.refreshing).toBe(false);
    expect(result.current.status).toBe('새로 고쳤습니다.');
    expect(announce).toHaveBeenLastCalledWith('새로 고쳤습니다.');
  });

  it('불러오는 동안 다시 불러도 한 번만 요청합니다', async () => {
    const { refetch, finish } = deferred();
    const { result } = await renderHook(() => useRefresh({ refetch }));
    await act(async () => {
      void result.current.refresh();
      void result.current.refresh();
    });
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(result.current.refreshing).toBe(true);
    expect(announce).toHaveBeenLastCalledWith('새로 고치는 중입니다.');
    await act(async () => finish());
    expect(result.current.refreshing).toBe(false);
  });

  it('실패하면 토스트와 화면 낭독기로 오류를 알리고 진행 표시를 끕니다', async () => {
    const refetch = jest
      .fn()
      .mockResolvedValue({ isError: true, error: new Error('Network request failed') });
    const { result } = await renderHook(() => useRefresh({ refetch }));
    await act(() => result.current.refresh());
    expect(toast.error).toHaveBeenCalledWith('네트워크 연결을 확인해 주세요.');
    expect(announce).toHaveBeenLastCalledWith('네트워크 연결을 확인해 주세요.');
    expect(result.current.refreshing).toBe(false);
  });
});

describe('새로 고침 버튼과 당김', () => {
  it('버튼을 누르면 다시 불러오고, 불러오는 동안 busy로 알리며 다시 눌리지 않습니다', async () => {
    const { refetch, finish } = deferred();
    await render(<Screen refetch={refetch} />);
    await fireEvent.press(screen.getByRole('button', { name: '새로 고침' }));
    expect(refetch).toHaveBeenCalledTimes(1);
    const busy = screen.getByRole('button', { name: '새로 고침' });
    expect(busy.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(busy);
    expect(refetch).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(
      screen.getByRole('button', { name: '새로 고침' }).props.accessibilityState,
    ).toMatchObject({ busy: false });
    expect(announce).toHaveBeenLastCalledWith('새로 고쳤습니다.');
  });

  it('목록을 아래로 당기면 버튼과 같은 조회를 다시 불러옵니다', async () => {
    const { refetch, finish } = deferred();
    await render(<Screen refetch={refetch} />);
    const { refreshControl } = screen.getByTestId('scroll').props;
    expect(refreshControl.props.refreshing).toBe(false);
    await act(async () => refreshControl.props.onRefresh());
    expect(refetch).toHaveBeenCalledTimes(1);
    // 당기는 동안 돌림표가 보이고, 끝나면 사라집니다.
    expect(screen.getByTestId('scroll').props.refreshControl.props.refreshing).toBe(true);
    await act(async () => finish());
    expect(screen.getByTestId('scroll').props.refreshControl.props.refreshing).toBe(false);
  });
});
