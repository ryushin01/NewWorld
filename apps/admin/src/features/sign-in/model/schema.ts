import { z } from 'zod';

/** 앱과 같은 아이디 규칙(영문 소문자·숫자·밑줄 4~20자)과 비밀번호 8자 이상. */
export const signInSchema = z.object({
  // 아이디는 앞뒤 공백을 지운 뒤 형식을 검사합니다.
  username: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{4,20}$/, '아이디는 영문 소문자·숫자·밑줄 4~20자입니다.'),
  // 비밀번호는 공백도 글자이므로 trim하지 않고 길이만 봅니다.
  password: z.string().min(8, '비밀번호는 8자 이상입니다.'),
});
export type SignInValues = z.infer<typeof signInSchema>;
