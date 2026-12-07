// Edge Function 타입 검사용 선언(`pnpm run typecheck:functions`). 배포에는 쓰이지 않습니다.
// Edge Function은 Deno에서 돌지만, Deno가 없어도 Node의 tsc와 supabase-js 타입으로 함수 코드를 검사하려고
// Deno 전역 객체와 npm: 주소의 모듈 모양을 여기서 알려 줍니다.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

// Deno의 npm: 가져오기를 node_modules의 같은 패키지 타입으로 이어 줍니다.
declare module 'npm:@supabase/supabase-js@2' {
  export * from '@supabase/supabase-js';
}

declare module 'npm:redaxios@0.5.1' {
  export * from 'redaxios';
  export { default } from 'redaxios';
}
