// 실제 Supabase 백엔드. 테이블·정책은 supabase/migrations/20261127000000_admin.sql입니다.
// 쓰기는 관리자(private.admins)만 RLS로 허용되고, 응답은 모두 Zod로 검사합니다.
// DB 칸 이름은 snake_case라 …Row 스키마로 검사한 뒤 to… 함수로 화면용 camelCase로 바꿉니다.

import { createClient, type PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';
import { env, toAuthEmail } from '../config/env';
import {
  AdminError,
  loreSchema,
  realmSchema,
  reportActionSchema,
  reportStatusSchema,
  reportTargetSchema,
  type AdminBackend,
  type AdminSession,
  type Badge,
  type Course,
  type Destination,
} from './types';

/** 앱과 로그인 정보가 섞이지 않게 저장소 키를 따로 씁니다. */
const client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { storageKey: 'newworld-admin.auth', persistSession: true, autoRefreshToken: true },
});

const AVATAR_BUCKET = 'avatars';
// 서명 주소의 유효 시간(초). 한 시간 뒤에는 목록을 다시 불러와야 사진이 보입니다.
const SIGNED_URL_TTL = 60 * 60;

const destinationRow = z.object({
  id: z.string(),
  realm: realmSchema,
  lore: loreSchema,
  name: z.string(),
  original_name: z.string(),
  tagline: z.string(),
  // group은 SQL 예약어라 DB에서는 group_name입니다.
  group_name: z.string(),
  location: z.string(),
  era: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  overview: z.string(),
  hidden: z.boolean(),
  updated_at: z.string(),
  updated_by: z.string().nullable(),
});
const courseRow = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  stops: z.array(z.string()),
  hidden: z.boolean(),
  updated_at: z.string(),
  updated_by: z.string().nullable(),
});
const badgeRow = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  tone: realmSchema,
  rule: z.string(),
  hidden: z.boolean(),
  updated_at: z.string(),
  updated_by: z.string().nullable(),
});
const stampRow = z.object({
  id: z.string(),
  user_id: z.string(),
  catalog_id: z.string(),
  checked_at: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  // numeric 칸은 문자열로 올 수 있어 z.coerce.number()로 숫자로 바꿉니다.
  distance_km: z.coerce.number(),
  method: z.enum(['gps', 'demo']),
  created_at: z.string(),
});
const userRow = z.object({
  id: z.string(),
  nickname: z.string(),
  avatar_path: z.string().nullable(),
  created_at: z.string(),
});
const reportRow = z.object({
  id: z.string(),
  reporter_id: z.string(),
  target_id: z.string(),
  target: reportTargetSchema,
  reason: z.string(),
  status: reportStatusSchema,
  resolution_note: z.string(),
  created_at: z.string(),
  handled_at: z.string().nullable(),
  handled_by: z.string().nullable(),
});

const toDestination = (row: z.infer<typeof destinationRow>): Destination => ({
  id: row.id,
  realm: row.realm,
  lore: row.lore,
  name: row.name,
  originalName: row.original_name,
  tagline: row.tagline,
  group: row.group_name,
  location: row.location,
  era: row.era,
  latitude: row.latitude,
  longitude: row.longitude,
  overview: row.overview,
  hidden: row.hidden,
  updatedAt: row.updated_at,
  updatedBy: row.updated_by,
});
const toCourse = (row: z.infer<typeof courseRow>): Course => ({
  id: row.id,
  title: row.title,
  summary: row.summary,
  stops: row.stops,
  hidden: row.hidden,
  updatedAt: row.updated_at,
  updatedBy: row.updated_by,
});
const toBadge = (row: z.infer<typeof badgeRow>): Badge => ({
  id: row.id,
  name: row.name,
  description: row.description,
  tone: row.tone,
  rule: row.rule,
  hidden: row.hidden,
  updatedAt: row.updated_at,
  updatedBy: row.updated_by,
});

/**
 * Postgres 오류 코드를 화면용 한국어 오류로 바꿉니다. 반환형 never는 늘 예외를 던진다는 뜻입니다.
 * 23505 고유 제약 위반, 42501 권한 없음, 23514 CHECK 제약(길이 등) 위반입니다.
 */
function fail(error: PostgrestError | Error): never {
  // 일반 Error에는 code가 없어 in 연산자로 먼저 확인합니다.
  const code = 'code' in error ? error.code : '';
  // 같은 ID로 만들려 한 경우입니다.
  if (code === '23505') throw new AdminError('같은 ID가 이미 있습니다.', 'conflict');
  // RLS 정책에 막힌 경우(관리자가 아님)입니다.
  if (code === '42501') throw new AdminError('관리자 권한이 없습니다.', 'forbidden');
  // 길이 상한 같은 CHECK 제약을 넘긴 경우입니다.
  if (code === '23514') throw new AdminError('입력값이 허용 범위를 벗어났습니다.', 'invalid');
  // 그 밖의 오류는 내부 내용을 숨기고 일반 문구로 바꿉니다.
  throw new AdminError('서버 요청에 실패했습니다. 잠시 뒤 다시 시도해 주세요.');
}

/** 목록 응답을 받아 오류를 바꾸고, 행마다 스키마로 검사합니다. */
async function rows<T>(
  query: PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  schema: z.ZodType<T>,
): Promise<T[]> {
  // Supabase 쿼리는 예외를 던지지 않고 { data, error }로 결과를 돌려줍니다.
  const { data, error } = await query;
  if (error) fail(error);
  // 서버 응답은 믿지 않고 스키마로 검사해, 어긋나면 화면에 잘못된 값이 가지 않게 합니다.
  const parsed = z.array(schema).safeParse(data ?? []);
  if (!parsed.success) throw new AdminError('서버 응답 형식이 예상과 다릅니다.');
  return parsed.data;
}

/** 한 행 응답(.single())을 배열로 감싸 rows로 같은 검사를 거칩니다. */
async function one<T>(
  query: PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  schema: z.ZodType<T>,
): Promise<T> {
  // .single() 결과는 객체 하나(없으면 null)라, 배열로 바꿔 rows 검사를 재사용합니다.
  const [row] = await rows(
    query.then(({ data, error }) => ({ data: data === null ? [] : [data], error })),
    schema,
  );
  // update가 조건에 맞는 행을 못 찾으면 null이 와서 이 경우가 됩니다.
  if (!row) throw new AdminError('항목을 찾을 수 없습니다.', 'not_found');
  return row;
}

/** 로그인했어도 관리자가 아니면(is_admin이 false) 바로 로그아웃시킵니다. */
async function currentSession(): Promise<AdminSession | null> {
  // getSession은 저장소에 남은 세션을 읽습니다(서버 요청 없음).
  const { data } = await client.auth.getSession();
  if (!data.session) return null;
  // rpc: DB 함수 is_admin()을 호출합니다. 현재 로그인 계정이 private.admins에 있는지 서버가 판단합니다.
  const { data: isAdmin, error } = await client.rpc('is_admin');
  if (error) fail(error);
  // 일반 회원 계정이면 로그인 상태를 남기지 않고 바로 끊습니다.
  if (isAdmin !== true) {
    await client.auth.signOut();
    throw new AdminError('관리자 계정이 아닙니다.', 'forbidden');
  }
  // 화면에 보일 이름은 가짜 이메일의 아이디 부분입니다.
  const email = data.session.user.email ?? '';
  return { name: email.split('@')[0] ?? '관리자', demo: false };
}

export const supabaseBackend: AdminBackend = {
  mode: 'supabase',
  getSession: currentSession,
  async signIn(credentials) {
    // 데모와 달리 실제 서버는 자격 증명이 꼭 필요합니다.
    if (!credentials) throw new AdminError('아이디와 비밀번호를 입력해 주세요.', 'invalid');
    // 앱과 같은 아이디 로그인이라 아이디를 가짜 이메일 주소로 바꿔 비밀번호 로그인에 씁니다.
    const { error } = await client.auth.signInWithPassword({
      email: toAuthEmail(credentials.username),
      password: credentials.password,
    });
    // 아이디가 없는지 비밀번호가 틀렸는지 구분하지 않고 같은 문구로 답합니다.
    if (error) throw new AdminError('아이디 또는 비밀번호가 맞지 않습니다.', 'invalid');
    // 로그인 뒤 관리자 여부까지 확인합니다(아니면 currentSession이 로그아웃시키고 오류를 던짐).
    const session = await currentSession();
    if (!session) throw new AdminError('로그인하지 못했습니다.');
    return session;
  },
  async signOut() {
    // 브라우저에 저장된 세션을 지우고 서버에 로그아웃을 알립니다.
    await client.auth.signOut();
  },
  async listDestinations() {
    // select('*')는 모든 칸, order는 최근 수정 순입니다. 숨김 행도 관리자는 RLS로 볼 수 있습니다.
    const list = await rows(
      client.from('catalog_destinations').select('*').order('updated_at', { ascending: false }),
      destinationRow,
    );
    // 행(snake_case)을 화면용 객체로 바꿉니다.
    return list.map(toDestination);
  },
  async saveDestination(input, mode) {
    // 숨김·수정 시각·수정자는 보내지 않습니다. 기본값과 DB 트리거가 채웁니다.
    const row = {
      id: input.id,
      realm: input.realm,
      lore: input.lore,
      name: input.name,
      original_name: input.originalName,
      tagline: input.tagline,
      group_name: input.group,
      location: input.location,
      era: input.era,
      latitude: input.latitude,
      longitude: input.longitude,
      overview: input.overview,
    };
    // .select().single()로 저장한 행을 바로 돌려받아 화면에 씁니다.
    const query =
      mode === 'create'
        ? client.from('catalog_destinations').insert(row).select().single()
        : client.from('catalog_destinations').update(row).eq('id', input.id).select().single();
    return toDestination(await one(query, destinationRow));
  },
  async setDestinationHidden(id, hidden) {
    // update 뒤 .eq('id', id)가 WHERE 조건입니다. 숨김 여부만 바꿉니다.
    const { error } = await client.from('catalog_destinations').update({ hidden }).eq('id', id);
    if (error) fail(error);
  },
  async listCourses() {
    // 코스는 ID 순으로 가져옵니다.
    const list = await rows(client.from('catalog_courses').select('*').order('id'), courseRow);
    return list.map(toCourse);
  },
  async saveCourse(input, mode) {
    // 코스는 숨김 여부를 뺀 칸만 보냅니다. 숨김은 setCourseHidden에서 바꿉니다.
    const row = { id: input.id, title: input.title, summary: input.summary, stops: input.stops };
    const query =
      mode === 'create'
        ? client.from('catalog_courses').insert(row).select().single()
        : client.from('catalog_courses').update(row).eq('id', input.id).select().single();
    return toCourse(await one(query, courseRow));
  },
  async setCourseHidden(id, hidden) {
    // id가 같은 코스 한 줄의 숨김 값만 바꿉니다.
    const { error } = await client.from('catalog_courses').update({ hidden }).eq('id', id);
    if (error) fail(error);
  },
  async listBadges() {
    // 뱃지는 ID 순으로 가져옵니다.
    const list = await rows(client.from('catalog_badges').select('*').order('id'), badgeRow);
    return list.map(toBadge);
  },
  async saveBadge(id, input) {
    // 이름·설명만 고치고, 고친 행을 돌려받아 화면에 씁니다.
    return toBadge(
      await one(
        client.from('catalog_badges').update(input).eq('id', id).select().single(),
        badgeRow,
      ),
    );
  },
  async setBadgeHidden(id, hidden) {
    // id가 같은 뱃지 한 줄의 숨김 값만 바꿉니다.
    const { error } = await client.from('catalog_badges').update({ hidden }).eq('id', id);
    if (error) fail(error);
  },
  async listStamps() {
    // 인증 기록을 최근 순으로 가져옵니다. 필요한 칸만 골라 받습니다.
    const list = await rows(
      client
        .from('checkins')
        .select(
          'id, user_id, catalog_id, checked_at, latitude, longitude, distance_km, method, created_at',
        )
        .order('checked_at', { ascending: false })
        // 최근 5,000건까지만 받습니다. 넘으면 기간 필터가 필요합니다.
        .limit(5000),
      stampRow,
    );
    // checkins 칸 이름(catalog_id)을 화면의 destinationId로 바꿉니다.
    return list.map((row) => ({
      id: row.id,
      userId: row.user_id,
      destinationId: row.catalog_id,
      checkedAt: row.checked_at,
      latitude: row.latitude,
      longitude: row.longitude,
      distanceKm: row.distance_km,
      method: row.method,
      createdAt: row.created_at,
    }));
  },
  async revokeStamp(id) {
    // 철회는 인증 기록 한 행을 지웁니다(RLS가 관리자만 허용).
    const { error } = await client.from('checkins').delete().eq('id', id);
    if (error) fail(error);
  },
  async listUsers() {
    // 본명이 빠진 관리자용 보기(admin_users)에서 최근 가입 순으로 가져옵니다.
    const list = await rows(
      client.from('admin_users').select('*').order('created_at', { ascending: false }),
      userRow,
    );
    // 사진 버킷은 비공개라 경로를 한꺼번에 서명 주소로 바꿉니다. 실패한 사진은 빈칸으로 둡니다.
    // 사진이 있는 회원의 경로만 모읍니다(flatMap으로 없는 사람은 건너뜀).
    const paths = list.flatMap((row) => (row.avatar_path ? [row.avatar_path] : []));
    const urls = new Map<string, string>();
    if (paths.length) {
      // createSignedUrls: 비공개 파일을 일정 시간만 볼 수 있는 주소로 바꿉니다.
      const { data } = await client.storage
        .from(AVATAR_BUCKET)
        .createSignedUrls(paths, SIGNED_URL_TTL);
      // 주소를 못 만든 파일은 signedUrl이 비어 있어 건너뜁니다.
      for (const item of data ?? [])
        if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
    return list.map((row) => ({
      id: row.id,
      nickname: row.nickname,
      // 서명 주소가 있으면 쓰고, 없으면 사진 없음(null)입니다.
      avatarUrl: row.avatar_path ? (urls.get(row.avatar_path) ?? null) : null,
      createdAt: row.created_at,
    }));
  },
  async listReports() {
    // 신고를 최근 접수 순으로 가져옵니다.
    const list = await rows(
      client.from('profile_reports').select('*').order('created_at', { ascending: false }),
      reportRow,
    );
    return list.map((row) => ({
      id: row.id,
      reporterId: row.reporter_id,
      targetId: row.target_id,
      target: row.target,
      reason: row.reason,
      status: row.status,
      resolutionNote: row.resolution_note,
      createdAt: row.created_at,
      handledAt: row.handled_at,
      handledBy: row.handled_by,
    }));
  },
  async handleReport(id, action, note) {
    // 조치와 같은 대상의 다른 신고 닫기까지 DB 함수 한 번(한 트랜잭션)으로 처리합니다.
    const { error } = await client.rpc('admin_handle_report', {
      p_report_id: id,
      // parse는 값이 허용 목록에 없으면 예외를 던져 엉뚱한 값이 서버로 가지 않게 합니다.
      p_action: reportActionSchema.parse(action),
      p_note: note,
    });
    // 처리 함수는 이유를 한국어로 돌려줍니다(이미 처리함, 권한 없음 등). 권한 오류만 forbidden, 나머지는 충돌로 봅니다.
    if (error)
      throw new AdminError(
        error.message || '신고를 처리하지 못했습니다.',
        error.code === '42501' ? 'forbidden' : 'conflict',
      );
  },
};
