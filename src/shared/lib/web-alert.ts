import { Alert, Platform } from 'react-native';

/**
 * react-native-web의 Alert.alert는 아무것도 하지 않아, 웹 데모에서 확인 창이 뜨지 않고
 * 삭제·로그아웃·나가기가 멈췄습니다. 웹에서만 브라우저 기본 창(alert·confirm)으로 바꿉니다.
 * 이 앱의 확인 창은 버튼이 없거나 닫기 하나, 또는 취소와 동작 하나뿐이라 이 두 창으로 충분합니다.
 */
export const installWebAlert = () => {
  if (Platform.OS !== 'web') return;
  // 같은 이름의 함수를 덮어써서, 앱 코드는 그대로 Alert.alert를 부르면 됩니다.
  Alert.alert = (title, message, buttons = [], options) => {
    // filter(Boolean)은 빈 값(undefined, '')을 빼는 짧은 쓰임입니다.
    const text = [title, message].filter(Boolean).join('\n\n');
    const cancel = buttons.find((button) => button.style === 'cancel');
    const action = buttons.find((button) => button !== cancel);
    // 동작 버튼이 없으면 알림만 띄웁니다.
    if (!action) {
      window.alert(text);
      cancel?.onPress?.();
      return;
    }
    // 확인을 누르면 동작, 취소를 누르면 취소 버튼의 함수를 부릅니다.
    if (window.confirm(text)) {
      action.onPress?.();
      return;
    }
    cancel?.onPress?.();
    options?.onDismiss?.();
  };
};
