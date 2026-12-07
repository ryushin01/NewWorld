// 인증 폼의 입력 검사(Zod 스키마)입니다. 화면은 이 스키마로 오류 문구를 보여 주고, 통과한 값만 서버로 보냅니다.

import { z } from 'zod';
import { isRecoveryCode, normalizeRecoveryCode } from '@/shared/lib';

/** 아이디는 영문 소문자로 맞춰 저장합니다. trim → toLowerCase가 먼저 값을 바꾼 뒤 검사합니다. */
const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, '아이디를 입력해 주세요.')
  // ^와 $는 처음과 끝, {4,20}은 4~20글자라는 뜻입니다.
  .regex(/^[a-z0-9_]{4,20}$/, '아이디는 영문 소문자, 숫자, 밑줄(_)로 4~20자입니다.');
// 새 비밀번호 규칙은 길이(8자 이상)만 봅니다.
const password = z.string().min(8, '비밀번호는 8자 이상으로 입력해 주세요.');
const nickname = z
  .string()
  .trim()
  .min(2, '닉네임은 2자 이상으로 입력해 주세요.')
  .max(20, '닉네임은 20자까지 입력할 수 있습니다.');
/** 본명은 비워도 됩니다(최대 길이만 검사). */
const realName = z.string().trim().max(40, '이름은 40자까지 입력할 수 있습니다.');

/** 제네릭 `<T extends {…}>`로 비밀번호 두 칸이 있는 어떤 폼에도 쓸 수 있게 합니다. */
const samePassword = <T extends { password: string; passwordConfirm: string }>(value: T) =>
  value.password === value.passwordConfirm;
/** path로 어느 칸에 오류를 붙일지 정합니다(비밀번호 확인 칸). */
const mismatch = { path: ['passwordConfirm'], message: '비밀번호가 서로 다릅니다.' };

/** 로그인은 새 규칙을 강제하지 않고 비어 있는지만 봅니다. */
export const signInSchema = z.object({
  username,
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
});
/** refine은 칸 하나가 아니라 여러 칸을 함께 보는 검사입니다. */
export const signUpSchema = z
  .object({ username, password, passwordConfirm: z.string(), nickname, name: realName })
  .refine(samePassword, mismatch);
/** 비밀번호 변경: 지금 비밀번호는 입력 여부만 보고, 맞는지는 서버가 확인합니다. */
export const changePasswordSchema = z
  .object({
    current: z.string().min(1, '지금 비밀번호를 입력해 주세요.'),
    password,
    passwordConfirm: z.string(),
  })
  .refine(samePassword, mismatch);
/** 프로필 수정은 닉네임과 이름만 다룹니다. */
export const profileSchema = z.object({ nickname, name: realName });

/** 복구: 아이디, 복구 코드, 새 비밀번호(와 확인)를 한 번에 검사합니다. */
export const recoverSchema = z
  .object({
    username,
    code: z
      .string()
      .min(1, '복구 코드를 입력해 주세요.')
      // 검사를 통과한 뒤 transform으로 하이픈·소문자를 정리한 값을 넘깁니다(입력 타입과 출력 타입이 달라짐).
      .refine(isRecoveryCode, '복구 코드는 영문과 숫자 12자입니다.')
      .transform(normalizeRecoveryCode),
    password,
    passwordConfirm: z.string(),
  })
  .refine(samePassword, mismatch);
/** 본인 확인용으로 지금 비밀번호만 받는 폼입니다. */
export const currentPasswordSchema = z.object({
  current: z.string().min(1, '지금 비밀번호를 입력해 주세요.'),
});
