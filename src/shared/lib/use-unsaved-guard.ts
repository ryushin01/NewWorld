import { usePreventRemove } from 'expo-router';
import { Alert } from 'react-native';

/**
 * 입력 중인 내용을 잃지 않도록 화면을 벗어나기 전에 확인 창을 띄웁니다.
 * 저장에 성공해 나갈 때는 돌려받은 함수(allowLeave)를 먼저 불러 확인 창 없이 나갑니다.
 */
export const useUnsavedGuard = (dirty: boolean) => {
  // expo-router의 usePreventRemove: dirty가 true인 동안 뒤로 가기·스와이프를 막고 콜백을 부릅니다.
  // repeat를 부르면 막았던 이동을 그대로 다시 실행합니다.
  const allowLeave = usePreventRemove(dirty, ({ repeat }) => {
    Alert.alert('작성을 그만둘까요?', '입력한 내용이 저장되지 않습니다.', [
      // style: 'cancel'은 iOS에서 굵게, 'destructive'는 빨갛게 보입니다.
      { text: '계속 작성', style: 'cancel' },
      {
        text: '나가기',
        style: 'destructive',
        onPress: repeat,
      },
    ]);
  });
  return allowLeave;
};
