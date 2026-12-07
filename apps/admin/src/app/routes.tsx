import { lazy, type ComponentType } from 'react';

type RouteDef = {
  pattern: string;
  // 화면 코드를 받아 옵니다. 화면을 옮길 때 이것으로 지연 로딩하고, 테스트는 모든 화면이 열리는지 봅니다.
  load: () => Promise<unknown>;
  Page: ComponentType;
};

// 모듈에서 이름으로 화면 컴포넌트를 꺼냅니다.
const pick = <K extends string>(module: Record<K, ComponentType>, name: K): ComponentType =>
  module[name];

/**
 * 화면마다 코드를 나눠(lazy + 동적 import), 옮길 때 받아 엽니다(받는 동안은 PageLoading).
 * lazy는 default 내보내기만 받으므로 이름 붙은 내보내기를 default로 바꿔 줍니다.
 */
const route = <K extends string>(
  pattern: string,
  load: () => Promise<Record<K, ComponentType>>,
  name: K,
): RouteDef => ({
  pattern,
  load,
  // 화면을 처음 그릴 때 load()로 코드를 받습니다.
  Page: lazy(() => load().then((module) => ({ default: pick(module, name) }))),
});

/** 위에서부터 맞춰 봅니다. 'new'가 ':id'보다 먼저 와야 합니다. */
export const ROUTES: RouteDef[] = [
  route('/dashboard', () => import('@admin/pages/dashboard'), 'DashboardPage'),
  route('/destinations', () => import('@admin/pages/destinations'), 'DestinationsPage'),
  route('/destinations/new', () => import('@admin/pages/destinations'), 'DestinationNewPage'),
  route('/destinations/:id', () => import('@admin/pages/destinations'), 'DestinationDetailPage'),
  route('/destinations/:id/edit', () => import('@admin/pages/destinations'), 'DestinationEditPage'),
  route('/courses', () => import('@admin/pages/courses'), 'CoursesPage'),
  route('/courses/new', () => import('@admin/pages/courses'), 'CourseNewPage'),
  route('/courses/:id/edit', () => import('@admin/pages/courses'), 'CourseEditPage'),
  route('/stamps', () => import('@admin/pages/stamps'), 'StampsPage'),
  route('/badges', () => import('@admin/pages/badges'), 'BadgesPage'),
  route('/users', () => import('@admin/pages/users'), 'UsersPage'),
  route('/users/:id', () => import('@admin/pages/users'), 'UserDetailPage'),
  route('/reports', () => import('@admin/pages/reports'), 'ReportsPage'),
];
