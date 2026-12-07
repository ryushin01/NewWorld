import { Button, ErrorState } from '@admin/shared/ui';
import { useSignIn } from '../model/use-sign-in';

/** 공개 데모의 입장 버튼. 아이디·비밀번호 없이 시드 데이터로 들어갑니다. */
export function DemoEntry() {
  const signIn = useSignIn();
  return (
    <div className="demo-entry">
      {/* 인자 없이 로그인하면 데모 백엔드가 시드 데이터로 입장시킵니다. 요청 중에는 disabled로 막습니다. */}
      <Button variant="solid" onClick={() => signIn.mutate(undefined)} disabled={signIn.isPending}>
        관리자로 둘러보기
      </Button>
      {/* 입장에 실패하면 오류를 보여 줍니다. */}
      {signIn.error ? <ErrorState error={signIn.error} /> : null}
    </div>
  );
}
