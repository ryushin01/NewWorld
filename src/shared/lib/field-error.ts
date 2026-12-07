// React Hook Form이 주는 오류 객체에서 화면에 보여 줄 문구 하나를 꺼냅니다.

export const fieldErrorMessage = (error: unknown): string | undefined => {
  // 오류가 없거나 객체가 아니면 보여 줄 문구도 없습니다.
  if (!error || typeof error !== 'object') return undefined;
  // `'키' in 객체`로 속성이 있는지 확인하면 TypeScript가 그 속성을 읽어도 된다고 좁혀 줍니다(타입 단언 없이).
  const message = 'message' in error ? error.message : undefined;
  // 배열 칸은 칸 전체 오류(예: 개수 초과)를 배열의 root 속성에 따로 둡니다.
  const root = 'root' in error ? error.root : undefined;
  // 칸 자체의 문구가 있으면 그것이 가장 정확합니다.
  if (typeof message === 'string' && message) return message;
  // 배열이면 원소 하나하나를 같은 함수로 다시 살펴봅니다(재귀). 처음 찾은 문구를 씁니다.
  if (Array.isArray(error)) {
    for (const item of error) {
      const found = fieldErrorMessage(item);
      if (found) return found;
    }
  }
  // 원소에서도 못 찾았으면 배열 전체 오류(root)를 봅니다.
  return fieldErrorMessage(root);
};
