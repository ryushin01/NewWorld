// shared/lib의 공개 입구입니다. 다른 계층은 '@/shared/lib'에서만 가져오고 안쪽 파일 경로를 직접 쓰지 않습니다.
// `export *`는 그 파일의 내보내기를 모두, `export { 이름 }`은 고른 것만 다시 내보냅니다.

export * from './errors';
export * from './format';
export { storageAdapter } from './storage';
export { isRecord, parseStoredJson } from './stored-json';
export { useUnsavedGuard } from './use-unsaved-guard';
export { distanceKm, formatDistance } from './geo';
export { CURRENCIES, CURRENCY_LABELS, formatMoney } from './currency';
export { useToday } from './use-today';
export { useCaptureShare } from './use-capture-share';
export { useSubmitLock } from './use-submit-lock';
export { installWebAlert } from './web-alert';
export { downloadOnWeb } from './web-download';
export { withTimeout } from './timeout';
export { fieldErrorMessage } from './field-error';
export { openInMaps, openLink } from './open-link';
export { matchesSearch, withParticle } from './hangul';
export {
  createRecoveryCode,
  formatRecoveryCode,
  hashRecoveryCode,
  isRecoveryCode,
  normalizeRecoveryCode,
} from './recovery-code';
