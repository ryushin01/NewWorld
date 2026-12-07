/** 전체 메뉴에 두는 화면. 영문은 크게 보이는 장식이고, 한국어 이름을 읽습니다. */
export const NAV_ITEMS = [
  { to: '/dashboard', en: 'Dashboard', ko: '대시보드' },
  { to: '/destinations', en: 'Destinations', ko: '여행지' },
  { to: '/courses', en: 'Courses', ko: '전설의 현장 코스' },
  { to: '/stamps', en: 'Stamps', ko: '현장 인증 스탬프' },
  { to: '/badges', en: 'Badges', ko: '기념 뱃지' },
  { to: '/users', en: 'Users', ko: '사용자' },
  { to: '/reports', en: 'Reports', ko: '신고 처리' },
] as const;
