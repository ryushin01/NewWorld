// 비밀번호를 잊었을 때 쓰는 복구 코드(12자)를 만들고 확인하는 곳입니다.

import * as Crypto from 'expo-crypto';
import { secureRandomBytes } from './random';

/** 헷갈리는 글자(0/O, 1/I/L)와 U를 뺀 30자. 12자를 뽑으면 약 59비트라 추측하기 어렵습니다. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const LENGTH = 12;

/** 보여 줄 때는 4자씩 끊습니다(K7MQ-2XWD-9PTA). `.{1,4}`는 "아무 글자 1~4개"를 뜻합니다. */
export const formatRecoveryCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? code;

/** 입력한 코드를 저장한 형식으로 맞춥니다. 대문자로 바꾸고 영문·숫자가 아닌 것(하이픈, 공백)을 지웁니다. */
export const normalizeRecoveryCode = (input: string) =>
  input.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** 길이가 맞고 모든 글자가 허용 목록에 있어야 합니다. */
export const isRecoveryCode = (input: string) => {
  const code = normalizeRecoveryCode(input);
  return code.length === LENGTH && [...code].every((char) => ALPHABET.includes(char));
};

export const createRecoveryCode = () => {
  let code = '';
  while (code.length < LENGTH) {
    // 바이트(0~255)를 30으로 나눈 나머지를 쓰면 앞쪽 글자가 더 자주 나옵니다. 30의 배수인 240 이상은 버려 고르게 뽑습니다.
    for (const byte of secureRandomBytes(LENGTH * 2)) {
      if (byte < 240 && code.length < LENGTH) code += ALPHABET[byte % ALPHABET.length];
    }
  }
  return code;
};

/** 서버와 기기에는 코드 원문이 아니라 SHA-256 해시만 저장합니다. 원문은 사용자만 압니다. */
export const hashRecoveryCode = (input: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, normalizeRecoveryCode(input));
