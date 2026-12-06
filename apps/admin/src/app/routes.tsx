import { lazy, type ComponentType } from 'react';

/** 화면마다 코드를 나눠, 화면을 옮길 때 받아 엽니다(받는 동안은 PageLoading). */
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((module) => ({ default: module[name] })));

const BadgesPage = page(() => import('@admin/pages/badges'), 'BadgesPage');
const CourseEditPage = page(() => import('@admin/pages/courses'), 'CourseEditPage');
const CourseNewPage = page(() => import('@admin/pages/courses'), 'CourseNewPage');
const CoursesPage = page(() => import('@admin/pages/courses'), 'CoursesPage');
const DashboardPage = page(() => import('@admin/pages/dashboard'), 'DashboardPage');
const DestinationDetailPage = page(
  () => import('@admin/pages/destinations'),
  'DestinationDetailPage',
);
const DestinationEditPage = page(() => import('@admin/pages/destinations'), 'DestinationEditPage');
const DestinationNewPage = page(() => import('@admin/pages/destinations'), 'DestinationNewPage');
const DestinationsPage = page(() => import('@admin/pages/destinations'), 'DestinationsPage');
const ReportsPage = page(() => import('@admin/pages/reports'), 'ReportsPage');
const StampsPage = page(() => import('@admin/pages/stamps'), 'StampsPage');
const UserDetailPage = page(() => import('@admin/pages/users'), 'UserDetailPage');
const UsersPage = page(() => import('@admin/pages/users'), 'UsersPage');

/** 위에서부터 맞춰 봅니다. 'new'가 ':id'보다 먼저 와야 합니다. */
export const ROUTES: { pattern: string; Page: ComponentType }[] = [
  { pattern: '/dashboard', Page: DashboardPage },
  { pattern: '/destinations', Page: DestinationsPage },
  { pattern: '/destinations/new', Page: DestinationNewPage },
  { pattern: '/destinations/:id', Page: DestinationDetailPage },
  { pattern: '/destinations/:id/edit', Page: DestinationEditPage },
  { pattern: '/courses', Page: CoursesPage },
  { pattern: '/courses/new', Page: CourseNewPage },
  { pattern: '/courses/:id/edit', Page: CourseEditPage },
  { pattern: '/stamps', Page: StampsPage },
  { pattern: '/badges', Page: BadgesPage },
  { pattern: '/users', Page: UsersPage },
  { pattern: '/users/:id', Page: UserDetailPage },
  { pattern: '/reports', Page: ReportsPage },
];
