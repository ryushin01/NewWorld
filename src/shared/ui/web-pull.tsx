// iOS·Android는 RefreshControl이 당김을 처리하므로 아무것도 그리지 않습니다. 웹은 web-pull.web.tsx가 대신 실립니다.

export const WebPull = (_: { refreshing: boolean; refresh: () => Promise<void> }) => null;
