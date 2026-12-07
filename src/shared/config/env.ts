// 앱 번들에 들어가는 공개 환경 변수입니다. EXPO_PUBLIC_으로 시작하는 값만 앱 코드에서 읽을 수 있고 누구나 볼 수 있으므로 비밀값은 넣지 않습니다.

export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  // 오류 모니터링(Sentry) 주소. 비어 있으면 아무것도 보내지 않습니다.
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? '',
};

/** 주소와 공개 키가 둘 다 있어야 서버 모드입니다. 하나라도 없으면 데모 모드로 돕니다. */
export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
