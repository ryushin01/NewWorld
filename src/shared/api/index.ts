// 데이터 계층의 공개 입구입니다. 앱이 쓰는 backend는 "서버(또는 데모) 백엔드 + 오프라인 대기열"을 한 번 감싼 것입니다.

import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { isSupabaseConfigured } from '../config';
import { withParticle } from '../lib/hangul';
import { photoStore } from '../lib/photo';
import { storageAdapter } from '../lib/storage';
import { demoBackend } from './demo-backend';
import { createOfflineBackend } from './offline-backend';
import type { Backend } from './types';

export * from './types';
export { fetchConditions } from './conditions';
export { QUERY_ROOTS } from './query-roots';
export { isDemoOffline, setDemoOffline } from './demo-backend';
export type { OutboxOp } from './offline-backend';

/**
 * Supabase 값이 있으면 서버 백엔드, 없으면 기기 안 데모 백엔드를 씁니다.
 * 서버 백엔드는 require로 그때만 불러와, 데모·웹 번들에는 Supabase 코드가 실행되지 않습니다.
 */
const base: Backend = isSupabaseConfigured
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('./supabase-backend') as typeof import('./supabase-backend')).supabaseBackend
  : demoBackend;

/** 저장소·사진 보관소·id 만들기를 바깥에서 넘겨(의존성 주입), 테스트는 가짜를 넣을 수 있습니다. */
export const { backend, sync } = createOfflineBackend(base, {
  storage: storageAdapter,
  photos: photoStore,
  newId: () => Crypto.randomUUID(),
});

/** useSyncExternalStore: React 바깥의 저장소(sync)를 구독하는 표준 훅입니다. 상태가 바뀌면 다시 그립니다. */
export const useSyncState = () => useSyncExternalStore(sync.subscribe, sync.getState);

/** 서버까지 올라갔는지에 따라 저장 완료 문구를 나눕니다. */
export const savedMessage = (subject: string) =>
  sync.getState().ops.some((op) => op.status === 'pending')
    ? `${withParticle(subject, '을/를')} 기기에 저장했습니다. 연결되면 자동으로 올립니다.`
    : `${withParticle(subject, '을/를')} 저장했습니다.`;
