import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button, ErrorState, Field } from '@admin/shared/ui';
import { signInSchema, type SignInValues } from '../model/schema';
import { useSignIn } from '../model/use-sign-in';

/** 실제 Supabase 모드의 관리자 로그인. 관리자 표(private.admins)에 있는 계정만 들어갑니다. */
export function SignInForm() {
  const signIn = useSignIn();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { username: '', password: '' },
  });
  return (
    <form
      className="form form--narrow"
      noValidate
      // handleSubmit: 검사를 통과한 값만 로그인 요청으로 보냅니다.
      onSubmit={handleSubmit((values) => signIn.mutate(values))}
    >
      <Field label="아이디" error={errors.username?.message} required>
        {(props) => (
          // autoComplete: 비밀번호 관리자가 칸을 알아보고 채울 수 있게 합니다.
          <input className="input" autoComplete="username" {...props} {...register('username')} />
        )}
      </Field>
      <Field label="비밀번호" error={errors.password?.message} required>
        {(props) => (
          <input
            className="input"
            // 입력한 글자를 가립니다.
            type="password"
            autoComplete="current-password"
            {...props}
            {...register('password')}
          />
        )}
      </Field>
      {/* 로그인에 실패하면 오류를 보여 줍니다. */}
      {signIn.error ? <ErrorState error={signIn.error} /> : null}
      {/* 요청 중에는 글자를 바꾸고 disabled로 중복 제출을 막습니다. */}
      <Button type="submit" variant="solid" disabled={signIn.isPending}>
        {signIn.isPending ? '확인하는 중' : '관리자 로그인'}
      </Button>
    </form>
  );
}
