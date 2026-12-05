export default {
  extends: ['stylelint-config-standard'],
  rules: {
    // 클래스 이름은 이 저장소의 기존 관례인 BEM(stops__add, card--active)을 씁니다.
    'selector-class-pattern': [
      '^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$',
      { message: (name) => `클래스 "${name}"는 BEM 소문자 이름이어야 합니다.` },
    ],
    // `:not(a):not(b)` → `:not(a, b)` 자동 변환은 선택자 특이도를 낮출 수 있어 쓰지 않습니다.
    'selector-not-notation': null,
    // Vite가 문자열 @import도 그대로 풀어 주므로 기존 표기를 지킵니다.
    'import-notation': 'string',
  },
  overrides: [
    {
      // 어드민 CSS는 덮어쓰기 순서와 선택자 특이도가 섞여 있어, 경고에 맞춰 규칙 순서를 옮기면 결과가 바뀔 수 있습니다.
      files: ['apps/admin/**/*.css'],
      rules: { 'no-descending-specificity': null },
    },
  ],
  ignoreFiles: [
    '**/dist/**',
    '**/node_modules/**',
    '**/.lighthouseci/**',
    '**/coverage/**',
    '**/playwright-report/**',
    '**/test-results/**',
  ],
};
