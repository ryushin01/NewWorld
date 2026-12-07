/**
 * 정한 시간 안에 끝나지 않으면 fallback을 돌려줍니다. 원래 작업은 멈추지 않고 결과만 기다리지 않습니다.
 * <T, F>는 제네릭: 작업 결과 타입 T, 대체값 타입 F를 부르는 쪽에 맞춰 정합니다.
 */
export const withTimeout = async <T, F>(
  work: Promise<T>,
  ms: number,
  fallback: F,
): Promise<T | F> => {
  // ReturnType<typeof setTimeout>은 플랫폼마다 다른 타이머 값 타입(number 또는 객체)을 그대로 씁니다.
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Promise.race는 먼저 끝난 쪽의 결과를 씁니다. 작업이 먼저면 작업 결과, 타이머가 먼저면 fallback입니다.
    return await Promise.race([
      work,
      new Promise<F>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
    // 먼저 끝나도 타이머를 지워, 부를 때마다 타이머가 남아 쌓이지 않게 합니다.
  } finally {
    clearTimeout(timer);
  }
};
