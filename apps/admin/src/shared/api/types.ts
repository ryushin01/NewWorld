// 어드민 데이터의 모양. Zod 스키마 하나로 검사(parse)와 타입(z.infer)을 함께 얻습니다.

import { z } from 'zod';

/** 실존 유적(real)인지 환상 세계(fantasy)인지 */
export const realmSchema = z.enum(['real', 'fantasy']);
export type Realm = z.infer<typeof realmSchema>;

/** 신화·전설은 환상 세계, 역사·사실은 실존 유적의 분류입니다(앱 myth.ts와 같음). */
export const loreSchema = z.enum(['myth', 'legend', 'history', 'fact']);
export type Lore = z.infer<typeof loreSchema>;

export const LORE_LABELS: Record<Lore, string> = {
  myth: '신화',
  legend: '전설',
  history: '역사',
  fact: '사실',
};
export const REALM_LABELS: Record<Realm, string> = { real: '실존 유적', fantasy: '환상 세계' };
/** 세계마다 고를 수 있는 분류 */
export const LORES_BY_REALM: Record<Realm, readonly Lore[]> = {
  real: ['history', 'fact'],
  fantasy: ['myth', 'legend'],
};

/** 입력 길이 상한. DB 제약(20261127000000_admin.sql)과 함께 고칩니다. */
export const LIMITS = {
  destinationName: 60,
  originalName: 100,
  tagline: 80,
  group: 40,
  location: 60,
  era: 60,
  overview: 2000,
  courseTitle: 40,
  courseSummary: 200,
  courseStops: 12,
  badgeName: 30,
  badgeDescription: 120,
  note: 200,
} as const;

/** 여행지·코스 ID 형식. 앱 카탈로그와 같이 영문 소문자·숫자를 하이픈(-)으로 잇습니다(예: machu-picchu). */
export const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ID는 영문 소문자·숫자와 하이픈(-)으로 적어 주세요.')
  .max(64, 'ID는 64자 이하입니다.');

// ISO 시각 문자열. 날짜 형식까지는 검사하지 않고 빈 값만 막습니다.
const isoDate = z.string().min(1);

export const destinationSchema = z.object({
  id: z.string().min(1),
  realm: realmSchema,
  lore: loreSchema,
  name: z.string(),
  originalName: z.string(),
  tagline: z.string(),
  group: z.string(),
  location: z.string(),
  era: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  overview: z.string(),
  // 앱에서 숨길지 여부. true면 앱 목록에서 빠지고 어드민에는 남습니다.
  hidden: z.boolean(),
  // 마지막으로 고친 시각(ISO 문자열)
  updatedAt: isoDate,
  // 마지막으로 고친 관리자(updated_by). 시드로 넣은 값은 비어 있습니다.
  updatedBy: z.string().nullable(),
});
export type Destination = z.infer<typeof destinationSchema>;

export const courseSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  summary: z.string(),
  // 코스에 들르는 여행지 id를 순서대로 담습니다.
  stops: z.array(z.string()),
  hidden: z.boolean(),
  updatedAt: isoDate,
  updatedBy: z.string().nullable(),
});
export type Course = z.infer<typeof courseSchema>;

export const badgeSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string(),
  // 뱃지 색 계열. 실존 유적(real)·환상 세계(fantasy) 중 어느 쪽 뱃지인지입니다.
  tone: realmSchema,
  // 획득 조건. 계산 규칙은 앱 코드(features/badges)에 있어 어드민에서는 바꾸지 않습니다.
  rule: z.string(),
  hidden: z.boolean(),
  updatedAt: isoDate,
  updatedBy: z.string().nullable(),
});
export type Badge = z.infer<typeof badgeSchema>;

/** 현장 인증 스탬프(DB의 checkins 행) */
export const stampSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  destinationId: z.string().min(1),
  checkedAt: isoDate,
  // 인증한 기기의 위치(checkins.latitude·longitude)
  latitude: z.number(),
  longitude: z.number(),
  // 인증 위치가 여행지에서 떨어진 거리(km)
  distanceKm: z.number(),
  // 인증 방식: gps는 실제 위치, demo는 위치 없이 데모로 한 인증
  method: z.enum(['gps', 'demo']),
  createdAt: isoDate,
});
export type Stamp = z.infer<typeof stampSchema>;

export const userSchema = z.object({
  id: z.string().min(1),
  nickname: z.string(),
  avatarUrl: z.string().nullable(),
  createdAt: isoDate,
});
export type AdminUser = z.infer<typeof userSchema>;

/**
 * 관리자 회원 보기(public.admin_users)의 한 줄. 본명은 없고, 사진은 저장소 경로입니다.
 * 화면에는 서명 주소(데모는 저장소 대역의 그림)로 바꾼 AdminUser를 줍니다.
 */
export const adminUserRowSchema = z.object({
  id: z.string().min(1),
  nickname: z.string(),
  avatarPath: z.string().nullable(),
  createdAt: isoDate,
});
export type AdminUserRow = z.infer<typeof adminUserRowSchema>;

export const reportTargetSchema = z.enum(['nickname', 'avatar']);
export type ReportTarget = z.infer<typeof reportTargetSchema>;
export const REPORT_TARGET_LABELS: Record<ReportTarget, string> = {
  nickname: '닉네임',
  avatar: '프로필 사진',
};

export const reportStatusSchema = z.enum(['open', 'resolved', 'dismissed']);
export type ReportStatus = z.infer<typeof reportStatusSchema>;
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  open: '처리 대기',
  resolved: '조치함',
  dismissed: '기각',
};

export const reportSchema = z.object({
  id: z.string().min(1),
  reporterId: z.string().min(1),
  targetId: z.string().min(1),
  // 신고된 항목: 닉네임 또는 프로필 사진
  target: reportTargetSchema,
  // 신고한 회원이 적은 이유
  reason: z.string(),
  status: reportStatusSchema,
  // 처리한 관리자가 남기는 메모(처리 전에는 빈 문자열)
  resolutionNote: z.string(),
  createdAt: isoDate,
  // 처리한 시각. 처리 대기 중이면 null입니다.
  handledAt: z.string().nullable(),
  // 처리한 관리자(handled_by)
  handledBy: z.string().nullable(),
});
export type Report = z.infer<typeof reportSchema>;

/** 신고 처리: 닉네임 초기화, 프로필 사진 내리기, 기각 */
export const reportActionSchema = z.enum(['reset_nickname', 'remove_avatar', 'dismiss']);
export type ReportAction = z.infer<typeof reportActionSchema>;

/** 폼에서 보내는 값. 숨김·수정 시각·수정자는 서버가 정합니다. */
export type DestinationInput = Omit<Destination, 'hidden' | 'updatedAt' | 'updatedBy'>;
export type CourseInput = Omit<Course, 'hidden' | 'updatedAt' | 'updatedBy'>;
export type BadgeInput = Pick<Badge, 'name' | 'description'>;

export type AdminSession = { name: string; demo: boolean };

/** 어드민 화면이 쓰는 데이터 입구. 데모(브라우저 저장소)와 Supabase가 같은 모양을 따라, 화면은 어느 쪽인지 모릅니다. */
export type AdminBackend = {
  mode: 'demo' | 'supabase';
  getSession(): Promise<AdminSession | null>;
  // 데모에서는 아이디·비밀번호 없이 관리자로 들어갑니다.
  signIn(credentials?: { username: string; password: string }): Promise<AdminSession>;
  signOut(): Promise<void>;
  listDestinations(): Promise<Destination[]>;
  // create는 같은 id가 있으면 conflict 오류, update는 없으면 not_found 오류입니다.
  saveDestination(input: DestinationInput, mode: 'create' | 'update'): Promise<Destination>;
  setDestinationHidden(id: string, hidden: boolean): Promise<void>;
  listCourses(): Promise<Course[]>;
  saveCourse(input: CourseInput, mode: 'create' | 'update'): Promise<Course>;
  setCourseHidden(id: string, hidden: boolean): Promise<void>;
  listBadges(): Promise<Badge[]>;
  saveBadge(id: string, input: BadgeInput): Promise<Badge>;
  setBadgeHidden(id: string, hidden: boolean): Promise<void>;
  listStamps(): Promise<Stamp[]>;
  revokeStamp(id: string): Promise<void>;
  listUsers(): Promise<AdminUser[]>;
  listReports(): Promise<Report[]>;
  handleReport(id: string, action: ReportAction, note: string): Promise<void>;
  // 데모 데이터를 처음 상태로 되돌립니다(데모 모드만 있음).
  resetDemo?(): Promise<void>;
};

/** 사용자에게 보여 줄 수 있는 오류. 메시지는 한국어이고 code로 종류를 나눕니다. */
export class AdminError extends Error {
  constructor(
    message: string,
    // 화면이 종류에 따라 안내를 달리할 수 있게 하는 구분 값입니다.
    readonly code: 'conflict' | 'not_found' | 'forbidden' | 'invalid' | 'unknown' = 'unknown',
  ) {
    super(message);
    // 콘솔·로그에서 일반 Error와 구분됩니다.
    this.name = 'AdminError';
  }
}
