// Supabase 서버 백엔드. 환경 변수가 있을 때만 index.ts가 require로 불러옵니다.
// DB 칸 이름은 snake_case(place_id), 앱 타입은 camelCase(placeId)라 행(Row)을 앱 모양으로 바꾸는 to… 함수와
// 앱 값을 행으로 바꾸는 …Payload 함수를 둡니다. 다른 회원의 행은 DB의 RLS(행 단위 보안)가 막으므로
// 조회에 user_id 조건을 따로 붙이지 않습니다.

// React Native에는 표준 URL이 완전하지 않아 Supabase 클라이언트가 쓰기 전에 채워 넣습니다(가장 먼저 불러와야 함).
import 'react-native-url-polyfill/auto';
import { createClient, type Session as SupabaseSession } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';
import { z } from 'zod';
import { env, PHOTO_BUCKET } from '../config';
import { isTransientError } from '../lib/errors';
import { compressPhoto } from '../lib/photo';
import { createRecoveryCode, hashRecoveryCode } from '../lib/recovery-code';
import { storageAdapter } from '../lib/storage';
import { isRecord, parseStoredJson } from '../lib/stored-json';
import { withTimeout } from '../lib/timeout';
import { chunk, fetchAllPages, PAGE_SIZE } from './pages';
import type {
  Backend,
  ChecklistItem,
  LocalPhoto,
  Photo,
  Place,
  PlaceInput,
  Profile,
  RecordSaveInput,
  Session,
  CheckIn,
  Trip,
  TripRecord,
} from './types';

const AUTH_STORAGE_KEY = 'newworld.supabase-auth';
const SIGN_OUT_TIMEOUT = 5000;
/** 비공개 버킷 사진의 서명 주소 유효 기간(초, 7일) */
const SIGNED_URL_TTL = 60 * 60 * 24 * 7;
/** 서명 주소 만들기와 파일 삭제는 한 번에 보내는 경로 수를 나눕니다. */
const STORAGE_BATCH = 100;

const client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    // 로그인 토큰을 기기 저장소에 둡니다. 앱을 다시 켜도 로그인이 남습니다.
    storage: storageAdapter,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    // 웹 브라우저처럼 주소창에서 토큰을 읽지 않습니다(앱에는 주소창이 없음).
    detectSessionInUrl: false,
  },
});

// 앱이 앞에 있을 때만 토큰을 자동 갱신합니다. 뒤로 가면 멈춰 배터리와 요청을 아낍니다.
AppState.addEventListener('change', (state) => {
  if (state === 'active') client.auth.startAutoRefresh();
  else client.auth.stopAutoRefresh();
});

/** 마지막 로그인 정보. 오프라인으로 앱을 열어 토큰 갱신이 실패해도 이것으로 로그인 상태를 이어 갑니다. */
const LAST_SESSION_KEY = 'newworld.last-session';

/** 이 기기에서 직접 로그아웃할 때 알릴 함수들. 끊긴 상태라 Supabase 이벤트가 오지 않을 때를 대비합니다. */
const localSignOutListeners = new Set<(session: Session | null) => void>();

/**
 * Supabase Auth는 이메일이 꼭 있어야 하므로 아이디를 앱 전용 주소로 바꿔 씁니다.
 * 이 주소로는 메일을 보내지 않으며(메일 인증 꺼짐) 화면에도 보이지 않습니다.
 */
const ID_DOMAIN = 'users.newworld.app';
const toAuthEmail = (username: string) => `${username}@${ID_DOMAIN}`;
const AVATAR_BUCKET = 'avatars';
const AVATAR_EDGE = 512;
const AVATAR_URL_TTL = 60 * 60;

/** Supabase 세션에서 앱에 필요한 회원 id와 아이디만 꺼냅니다. */
const toSession = (session: SupabaseSession | null): Session | null =>
  session ? { userId: session.user.id, username: (session.user.email ?? '').split('@')[0] } : null;

/** 로그인 정보를 기기에 남기고(오프라인 대비) 그대로 돌려줍니다. */
const rememberSession = (session: Session | null) => {
  if (session) storageAdapter.setItem(LAST_SESSION_KEY, JSON.stringify(session));
  return session;
};

const lastSession = (): Session | null => {
  const stored = parseStoredJson(storageAdapter.getItem(LAST_SESSION_KEY));
  // 깨졌거나 모양이 다르면 저장된 세션이 없는 것으로 봅니다(오프라인에서 앱을 열 때 막히지 않게).
  if (!isRecord(stored) || typeof stored.userId !== 'string') return null;
  const username = typeof stored.username === 'string' ? stored.username : undefined;
  const email = typeof stored.email === 'string' ? stored.email : undefined;
  return { userId: stored.userId, username: username ?? email?.split('@')[0] ?? '' };
};

/** place_summaries 뷰의 행. 기록 수와 최근 방문일은 뷰가 계산해 붙입니다. */
type PlaceRow = {
  id: string;
  name: string;
  kind: Place['kind'];
  address: string;
  latitude: number;
  longitude: number;
  memo: string;
  tags: string[];
  catalog_id: string | null;
  wishlisted: boolean;
  created_at: string;
  record_count?: number;
  last_visited_at?: string | null;
};

/** 키 순서로 받은 행을 화면 순서로 맞춥니다(최근 것부터, 오래된 것부터 등). direction -1이면 거꾸로입니다. */
const byText =
  <T>(read: (row: T) => string | null, direction: 1 | -1 = 1) =>
  (a: T, b: T) => {
    const left = read(a);
    const right = read(b);
    // 값이 없으면(시작일 없는 여정) 뒤로 보냅니다.
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    // ISO 날짜·시각 문자열이라 글자 순서가 시간 순서입니다(언어별 정렬 규칙은 쓰지 않음).
    return (left < right ? -1 : left > right ? 1 : 0) * direction;
  };

const toPlace = (row: PlaceRow): Place => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  address: row.address,
  latitude: row.latitude,
  longitude: row.longitude,
  memo: row.memo,
  tags: row.tags,
  catalogId: row.catalog_id,
  wishlisted: row.wishlisted,
  recordCount: row.record_count ?? 0,
  lastVisitedAt: row.last_visited_at ?? null,
  createdAt: row.created_at,
});

const placePayload = ({ catalogId, ...input }: PlaceInput) => ({
  ...input,
  catalog_id: catalogId,
});

type ChecklistRow = Omit<ChecklistItem, 'listName'> & { list_name: string };

type TripRow = {
  id: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  stops: string[];
  memo: string;
};

const toTrip = (row: TripRow): Trip => ({
  id: row.id,
  title: row.title,
  startDate: row.start_date,
  endDate: row.end_date,
  stops: row.stops,
  memo: row.memo,
});

type CheckInRow = {
  id: string;
  catalog_id: string;
  checked_at: string;
  latitude: number;
  longitude: number;
  // numeric 칸은 정밀도를 지키려고 문자열로 올 수 있어 Number로 바꿉니다.
  distance_km: number | string;
  method: CheckIn['method'];
};

const CHECKIN_SELECT = 'id, catalog_id, checked_at, latitude, longitude, distance_km, method';

const toCheckIn = (row: CheckInRow): CheckIn => ({
  id: row.id,
  catalogId: row.catalog_id,
  checkedAt: row.checked_at,
  latitude: row.latitude,
  longitude: row.longitude,
  distanceKm: Number(row.distance_km),
  method: row.method,
});

type PhotoRow = {
  id: string;
  storage_path: string;
  width: number;
  height: number;
  position: number;
};

type RecordRow = {
  id: string;
  place_id: string;
  visited_at: string;
  title: string;
  memo: string;
  party_size: number | null;
  members: string[];
  rating: number | null;
  weather: string;
  temperature: number | string | null;
  transport: string;
  lodging: string;
  cost: number | null;
  currency: string;
  highlights: string;
  gateway: string;
  encounters: string;
  souvenir: string;
  places: { name: string; kind: Place['kind'] } | null;
  record_photos: PhotoRow[];
};

/** 기록과 함께 장소 이름·종류(places)와 사진(record_photos)을 한 번에 가져옵니다(PostgREST 관계 조회). */
const RECORD_SELECT =
  '*, places(name, kind), record_photos(id, storage_path, width, height, position)';

/** 사진 버킷은 비공개라 기간이 정해진 서명 주소를 받아야 볼 수 있습니다. 경로 → 주소 Map을 돌려줍니다. */
const signPhotos = async (rows: PhotoRow[]): Promise<Map<string, string>> => {
  // 저장소 경로 → 서명 주소를 모아 둡니다.
  const urls = new Map<string, string>();
  for (const paths of chunk(
    rows.map((row) => row.storage_path),
    STORAGE_BATCH,
  )) {
    // 경로 여러 개의 서명 주소를 한 번에 요청합니다. 주소는 SIGNED_URL_TTL초 동안만 유효합니다.
    const { data, error } = await client.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_TTL);
    if (error) throw error;
    for (const item of data) {
      // 개별 경로가 실패하면 path나 signedUrl이 비어 올 수 있어 채워진 것만 담습니다.
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
  }
  return urls;
};

const toRecords = async (rows: RecordRow[]): Promise<TripRecord[]> => {
  // 모든 기록의 사진 주소를 한 번에 서명받아, 기록마다 따로 요청하지 않습니다.
  const urls = await signPhotos(rows.flatMap((row) => row.record_photos));
  return rows.map((row) => ({
    id: row.id,
    placeId: row.place_id,
    placeName: row.places?.name ?? '',
    placeKind: row.places?.kind ?? 'real',
    visitedAt: row.visited_at,
    title: row.title,
    memo: row.memo,
    partySize: row.party_size,
    members: row.members,
    rating: row.rating,
    weather: row.weather,
    temperature: row.temperature === null ? null : Number(row.temperature),
    transport: row.transport,
    lodging: row.lodging,
    cost: row.cost,
    currency: row.currency,
    highlights: row.highlights,
    gateway: row.gateway,
    encounters: row.encounters,
    souvenir: row.souvenir,
    // sort는 원본 배열을 바꾸므로 복사본([...])을 정렬합니다.
    photos: [...row.record_photos]
      .sort((a, b) => a.position - b.position)
      .map((photo): Photo => ({
        id: photo.id,
        path: photo.storage_path,
        url: urls.get(photo.storage_path) ?? '',
        width: photo.width,
        height: photo.height,
      })),
  }));
};

const recordPayload = ({ record }: RecordSaveInput) => ({
  place_id: record.placeId,
  visited_at: record.visitedAt,
  title: record.title,
  memo: record.memo,
  party_size: record.partySize,
  members: record.members,
  rating: record.rating,
  weather: record.weather,
  temperature: record.temperature,
  transport: record.transport,
  lodging: record.lodging,
  cost: record.cost,
  currency: record.currency,
  highlights: record.highlights,
  gateway: record.gateway,
  encounters: record.encounters,
  souvenir: record.souvenir,
});

type ProfileRow = { nickname: string; name: string; avatar_path: string | null };

const toProfile = async (row: ProfileRow): Promise<Profile> => {
  // 프로필 사진이 없으면 주소를 만들 필요가 없습니다.
  if (!row.avatar_path) return { nickname: row.nickname, name: row.name, avatarUrl: null };
  // 사진 주소를 받지 못해도(일시 오류, 지워진 파일) 닉네임과 이름은 보여 줍니다.
  const { data, error } = await client.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(row.avatar_path, AVATAR_URL_TTL);
  return { nickname: row.nickname, name: row.name, avatarUrl: error ? null : data.signedUrl };
};

/** 메일로 확인할 수 없으므로 지금 비밀번호로 다시 로그인해 본인인지 확인합니다. */
const verifyPassword = async (password: string) => {
  // 지금 로그인한 계정의 앱 전용 이메일(아이디@앱 도메인)을 읽습니다.
  const { data } = await client.auth.getSession();
  const email = data.session?.user.email;
  if (!email) throw new Error('로그인이 필요합니다.');
  // 비밀번호가 틀리면 error가 와서 아래에서 던집니다.
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
};

/** 새 복구 코드를 만들어 해시만 서버에 저장하고 원문을 돌려줍니다. 저장하지 못하면 null입니다. */
const saveRecoveryCode = async () => {
  const recoveryCode = createRecoveryCode();
  // DB 함수(rpc) set_recovery_code가 해시를 저장합니다. 원문은 서버로 보내지 않습니다.
  const { error } = await client.rpc('set_recovery_code', {
    p_code_hash: await hashRecoveryCode(recoveryCode),
  });
  // 저장에 실패하면 코드를 알려도 쓸 수 없으니 null로 돌려줘 화면이 안내하게 합니다.
  return { recoveryCode: error ? null : recoveryCode };
};

/** Edge Function이 돌려준 오류 문구를 꺼냅니다. 응답이 없는 연결 오류는 그대로 둡니다. */
const functionError = async (error: unknown) => {
  // Edge Function 오류는 error.context에 원래 HTTP 응답(Response)을 담아 옵니다.
  const context = isRecord(error) ? error.context : undefined;
  if (context instanceof Response) {
    // 본문이 JSON이 아니어도 실패하지 않도록 null로 받습니다.
    const body: unknown = await context.json().catch(() => null);
    if (isRecord(body) && typeof body.error === 'string' && body.error)
      return new Error(body.error);
  }
  return error;
};

/** 지금 로그인한 회원 id. 로그인하지 않았으면 오류를 던집니다. */
const currentUserId = async () => {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('로그인이 필요합니다.');
  return data.session.user.id;
};

/** 사진 파일을 STORAGE_BATCH개씩 나눠 지웁니다. */
const removeFiles = async (paths: string[]) => {
  for (const batch of chunk(paths, STORAGE_BATCH)) {
    // Storage는 한 번에 지울 경로 수를 나눠 보냅니다.
    const { error } = await client.storage.from(PHOTO_BUCKET).remove(batch);
    if (error) throw error;
  }
};

/** 업로드 직후 끊겨 행 없이 남은 파일을 지웁니다. 실패해도 저장 결과에는 영향이 없습니다. */
const removeOrphanFiles = async (userId: string, recordId: string) => {
  try {
    // 이 기록의 사진 폴더입니다. 실제로 올라간 파일 목록과 사진 행을 함께 비교합니다.
    const folder = `${userId}/${recordId}`;
    // Promise.all로 폴더 목록과 사진 행을 동시에 받습니다.
    const [{ data: files }, { data: rows }] = await Promise.all([
      client.storage.from(PHOTO_BUCKET).list(folder),
      client.from('record_photos').select('storage_path').eq('record_id', recordId),
    ]);
    // 사진 행이 가리키는 경로가 아닌 파일이 행 없이 남은 파일입니다.
    const used = new Set((rows ?? []).map((row) => row.storage_path));
    const orphans = (files ?? [])
      .map((file) => `${folder}/${file.name}`)
      .filter((path) => !used.has(path));
    await removeFiles(orphans);
  } catch {
    // 다음 저장 때 다시 정리합니다.
  }
};

/** 기록의 사진을 입력과 맞춥니다: 새 사진 올리기 → 남긴 사진 순서 고치기 → 뺀 사진 지우기. */
const syncPhotos = async (recordId: string, input: RecordSaveInput) => {
  const userId = await currentUserId();
  // 이 기록에 지금 저장된 사진 행(수정 전 상태)을 읽습니다.
  const { data: existing, error } = await client
    .from('record_photos')
    .select('id, storage_path')
    .eq('record_id', recordId);
  if (error) throw error;

  const keptIds = new Set(input.keptPhotos.map((photo) => photo.id));
  // 남긴 목록에 없는 기존 사진이 이번 저장에서 뺀 사진입니다.
  const removed = (existing ?? []).filter((row) => !keptIds.has(row.id));

  // 올린 파일 경로를 모아 두었다가 중간에 실패하면 지웁니다.
  const uploaded: string[] = [];
  try {
    // 새 사진을 올리고 사진 표에 넣을 행을 받습니다.
    const rows = await uploadAll(
      userId,
      recordId,
      input.newPhotos,
      input.keptPhotos.length,
      uploaded,
    );
    if (rows.length > 0) {
      // 올라간 파일의 행을 한 번에 추가합니다.
      const { error: insertError } = await client.from('record_photos').insert(rows);
      if (insertError) throw insertError;
    }
  } catch (uploadError) {
    // 일부만 올라간 파일이 저장소에 남지 않게 지웁니다. 지우기 실패는 무시하고 원래 오류를 던집니다.
    await removeFiles(uploaded).catch(() => undefined);
    throw uploadError;
  }

  // 남긴 사진의 새 순서(position)를 한꺼번에 저장합니다.
  const orderResults = await Promise.all(
    input.keptPhotos.map((photo, position) =>
      client.from('record_photos').update({ position }).eq('id', photo.id),
    ),
  );
  // 하나라도 실패했으면 그 오류를 던집니다.
  const orderError = orderResults.find((result) => result.error)?.error;
  if (orderError) throw orderError;
  // 행을 먼저 지우고 파일을 지웁니다. 반대로 하면 실패했을 때 행이 없는 파일을 가리킵니다.
  if (removed.length > 0) {
    // 뺀 사진의 행을 id로 지웁니다.
    const { error: deleteError } = await client
      .from('record_photos')
      .delete()
      .in(
        'id',
        removed.map((row) => row.id),
      );
    if (deleteError) throw deleteError;
    await removeFiles(removed.map((row) => row.storage_path));
  }
  // 마지막으로 행 없이 남은 파일이 있으면 정리합니다.
  await removeOrphanFiles(userId, recordId);
};

/** 사진을 한 장씩 줄여 올리고, 사진 표에 넣을 행을 만듭니다. 경로는 "회원 id/기록 id/무작위.jpg"라 버킷 정책이 첫 칸으로 주인을 확인합니다. */
const uploadAll = async (
  userId: string,
  recordId: string,
  photos: LocalPhoto[],
  startPosition: number,
  uploaded: string[],
) => {
  const rows = [];
  for (const [index, photo] of photos.entries()) {
    // 서버에 올리기 전에 긴 변을 줄이고 JPEG로 바꿉니다.
    const { bytes, width, height } = await compressPhoto(photo);
    const path = `${userId}/${recordId}/${Crypto.randomUUID()}.jpg`;
    const { error } = await client.storage
      .from(PHOTO_BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg' });
    if (error) throw error;
    // 올린 경로를 기록해 두어, 뒤 사진이 실패하면 지울 수 있게 합니다.
    uploaded.push(path);
    rows.push({
      record_id: recordId,
      storage_path: path,
      width,
      height,
      position: startPosition + index,
    });
  }
  return rows;
};

/** place-search Edge Function의 응답 모양. 외부 입력이라 Zod로 검사한 뒤에 씁니다. */
const searchResponse = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      address: z.string(),
      latitude: z.number(),
      longitude: z.number(),
    }),
  ),
});

const reverseResponse = z.object({ address: z.string() });

/** .single()은 정확히 한 행이 아니면 오류를 내는 쿼리 빌더 메서드입니다. 기록 한 건을 사진 주소와 함께 읽습니다. */
const getRecord = async (id: string) => {
  const { data, error } = await client.from('records').select(RECORD_SELECT).eq('id', id).single();
  if (error) throw error;
  const [record] = await toRecords([data as RecordRow]);
  return record;
};

const getPlace = async (id: string) => {
  // place_summaries 뷰는 기록 수·최근 방문일을 계산해 붙여 줍니다.
  const { data, error } = await client.from('place_summaries').select('*').eq('id', id).single();
  if (error) throw error;
  return toPlace(data as PlaceRow);
};

export const supabaseBackend: Backend = {
  mode: 'supabase',
  auth: {
    getCachedSession: lastSession,
    async getSession() {
      const { data, error } = await client.auth.getSession();
      // 토큰이 만료된 채 오프라인이면 갱신에 실패합니다. 이때 로그아웃시키지 않고 마지막 로그인을 씁니다.
      if (!data.session && error && isTransientError(error)) return lastSession();
      // 로그인 상태를 기기에 기억해 두었다가 오프라인에서 씁니다.
      return rememberSession(toSession(data.session));
    },
    // 서버 요청을 보낼 수 있는 상태인지. 갱신에 실패하면 클라이언트가 anon 키로 요청을 보내, 저장은 거절되고 조회는 빈 목록이 됩니다.
    async isReady() {
      const { data } = await client.auth.getSession();
      return !!data.session;
    },
    subscribe(listener) {
      localSignOutListeners.add(listener);
      // Supabase가 로그인·로그아웃·토큰 갱신 때 부르는 구독입니다.
      const { data } = client.auth.onAuthStateChange((event, session) => {
        // 진짜 로그아웃이면 기억해 둔 마지막 로그인도 지웁니다.
        if (event === 'SIGNED_OUT') storageAdapter.removeItem(LAST_SESSION_KEY);
        else if (!session) {
          // 초기 이벤트의 빈 세션은 오프라인 토큰 갱신 실패일 수 있어 마지막 로그인을 알립니다.
          listener(lastSession());
          return;
        }
        listener(rememberSession(toSession(session)));
      });
      return () => {
        localSignOutListeners.delete(listener);
        // Supabase 쪽 구독도 해제합니다.
        data.subscription.unsubscribe();
      };
    },
    async signIn(username, password) {
      // 아이디를 앱 전용 이메일로 바꿔 로그인합니다. 성공하면 onAuthStateChange가 세션 변화를 알립니다.
      const { error } = await client.auth.signInWithPassword({
        email: toAuthEmail(username),
        password,
      });
      if (error) throw error;
    },
    async signUp({ username, password, nickname, name }) {
      // 닉네임과 본명은 가입 메타데이터로 넘기고, DB 트리거가 프로필 행을 만듭니다.
      const { error } = await client.auth.signUp({
        email: toAuthEmail(username),
        password,
        options: { data: { nickname, name } },
      });
      if (error) throw error;
      // 가입한 직후 복구 코드를 만들어 해시만 서버에 저장합니다.
      return saveRecoveryCode();
    },
    // 복구 코드 확인과 비밀번호 바꾸기는 관리자 권한이 필요해 Edge Function(recover-account)이 합니다.
    async recover({ username, code, password }) {
      const { data, error } = await client.functions.invoke<{ recoveryCode: string | null }>(
        'recover-account',
        { body: { username, code, password } },
      );
      // 서버가 보낸 오류 문구(잠금 등)를 꺼내 던집니다.
      if (error) throw await functionError(error);
      // 비밀번호를 바꾼 뒤 새 비밀번호로 로그인합니다.
      const { error: signInError } = await client.auth.signInWithPassword({
        email: toAuthEmail(username),
        password,
      });
      if (signInError) throw signInError;
      return { recoveryCode: data?.recoveryCode ?? null };
    },
    async resetRecoveryCode(current) {
      // 지금 비밀번호가 맞아야 새 복구 코드를 발급합니다.
      await verifyPassword(current);
      const result = await saveRecoveryCode();
      if (!result.recoveryCode) throw new Error('복구 코드를 만들지 못했습니다.');
      return result;
    },
    async browse() {
      throw new Error('둘러보기는 데모 모드에서만 쓸 수 있습니다.');
    },
    async signOut() {
      // 이 기기만 로그아웃합니다(scope: 'local'). 기본값(global)은 같은 계정의 다른 기기까지 모두 로그아웃시킵니다.
      // local은 요청 전에 이 기기의 세션부터 지우므로 끊겨 있어도 로그아웃되고, 서버 쪽 토큰은 요청이 닿으면 지웁니다.
      // 토큰이 만료된 채 끊겨 있으면 갱신 재시도가 길어지므로 오래 기다리지 않고 기기에서 직접 정리합니다.
      await withTimeout(client.auth.signOut({ scope: 'local' }), SIGN_OUT_TIMEOUT, null).catch(
        () => undefined,
      );
      storageAdapter.removeItem(AUTH_STORAGE_KEY);
      storageAdapter.removeItem(LAST_SESSION_KEY);
      localSignOutListeners.forEach((listener) => listener(null));
    },
    async updatePassword(current, next) {
      await verifyPassword(current);
      // 로그인한 본인의 비밀번호를 새 값으로 바꿉니다.
      const { error } = await client.auth.updateUser({ password: next });
      if (error) throw error;
      // 비밀번호를 바꾸면 다른 기기에 남은 로그인을 끊습니다. 실패해도 비밀번호는 이미 바뀌었습니다.
      await client.auth.signOut({ scope: 'others' }).catch(() => undefined);
    },
    // 회원 삭제는 관리자 권한이 필요해 Edge Function(delete-account)이 데이터·파일과 함께 지웁니다.
    async deleteAccount() {
      const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
      if (error) throw error;
      // 서버에서 이미 지워진 계정이라 이 기기의 로그인 정보만 정리합니다.
      await client.auth.signOut({ scope: 'local' });
    },
  },
  profile: {
    // RLS가 본인 행만 보여 주므로 조건 없이 .single()로 한 행을 받습니다.
    async get() {
      const { data, error } = await client
        .from('profiles')
        .select('nickname, name, avatar_path')
        .single();
      if (error) throw error;
      return toProfile(data as ProfileRow);
    },
    // avatar가 undefined면 사진을 그대로 두고, null이면 지우고, 값이 있으면 새 사진으로 바꿉니다.
    async update({ nickname, name, avatar }) {
      const userId = await currentUserId();
      // 이전 사진 경로를 알아야 새 사진 저장 뒤 지울 수 있어 먼저 읽습니다.
      const { data: before, error: readError } = await client
        .from('profiles')
        .select('avatar_path')
        .single();
      if (readError) throw readError;
      const previous: string | null = before.avatar_path;
      let avatarPath = previous;
      if (avatar !== undefined) {
        // 사진을 바꾸거나 지우는 경우라 먼저 비우고, 새 사진이 있을 때만 다시 채웁니다.
        avatarPath = null;
        if (avatar) {
          // 프로필 사진은 작게 보이므로 긴 변을 512로 줄입니다.
          const { bytes } = await compressPhoto(avatar, AVATAR_EDGE);
          // 첫 폴더가 회원 id라 버킷 정책이 본인 폴더인지 확인합니다. 파일 이름은 무작위입니다.
          avatarPath = `${userId}/${Crypto.randomUUID()}.jpg`;
          const { error } = await client.storage
            .from(AVATAR_BUCKET)
            .upload(avatarPath, bytes, { contentType: 'image/jpeg' });
          if (error) throw error;
        }
      }
      const { data, error } = await client
        .from('profiles')
        .update({ nickname, name, avatar_path: avatarPath, updated_at: new Date().toISOString() })
        .eq('id', userId)
        .select('nickname, name, avatar_path')
        .single();
      // 프로필 저장이 실패하면 방금 올린 새 사진을 지웁니다.
      if (error) {
        if (avatarPath && avatarPath !== previous) {
          await client.storage.from(AVATAR_BUCKET).remove([avatarPath]);
        }
        throw error;
      }
      // 새 프로필을 저장한 뒤에 이전 사진을 지웁니다. 실패해도 프로필은 이미 바뀌었습니다.
      if (previous && previous !== avatarPath) {
        await client.storage.from(AVATAR_BUCKET).remove([previous]);
      }
      return toProfile(data as ProfileRow);
    },
  },
  places: {
    async list() {
      // 서버 조회에는 한 번에 받는 행 수 상한이 있어, id 순으로 PAGE_SIZE개씩 이어 받아 합칩니다.
      const rows = await fetchAllPages<PlaceRow>(
        (after) => {
          const query = client.from('place_summaries').select('*').order('id').limit(PAGE_SIZE);
          return after ? query.gt('id', after) : query;
        },
        (row) => row.id,
      );
      // 받은 행은 id 순이므로 화면 순서(최근에 만든 것부터)로 다시 정렬합니다.
      return rows.sort(byText((row) => row.created_at, -1)).map(toPlace);
    },
    get: getPlace,
    // upsert: 오프라인에서 미리 정한 id로 다시 보내도 중복되지 않습니다.
    async create(input, id) {
      const { data, error } = await client
        .from('places')
        .upsert({ ...placePayload(input), ...(id ? { id } : {}) })
        .select('id')
        .single();
      if (error) throw error;
      // 쓰기 결과에는 뷰가 계산한 값이 없어 뷰에서 다시 읽어 돌려줍니다.
      return getPlace(data.id);
    },
    async update(id, input) {
      const { error } = await client.from('places').update(placePayload(input)).eq('id', id);
      if (error) throw error;
      return getPlace(id);
    },
    async remove(id) {
      // 행이 먼저 지워지면 경로를 알 수 없으므로 사진 경로부터 조회합니다.
      const records = await fetchAllPages<{
        id: string;
        record_photos: { storage_path: string }[];
      }>(
        (after) => {
          const query = client
            .from('records')
            .select('id, record_photos(storage_path)')
            .eq('place_id', id)
            .order('id')
            .limit(PAGE_SIZE);
          return after ? query.gt('id', after) : query;
        },
        (row) => row.id,
      );
      // 지울 파일 경로를 평평한 한 목록으로 모읍니다.
      const paths = records.flatMap((record) =>
        record.record_photos.map((photo) => photo.storage_path),
      );
      // 장소를 지우면 DB가 기록과 사진 행을 함께 지웁니다(on delete cascade). 파일은 직접 지웁니다.
      const { error } = await client.from('places').delete().eq('id', id);
      if (error) throw error;
      await removeFiles(paths);
    },
  },
  records: {
    async list(filter) {
      const rows = await fetchAllPages<RecordRow>(
        (after) => {
          // placeId가 있으면 그 장소의 기록만 요청합니다.
          let query = client.from('records').select(RECORD_SELECT).order('id').limit(PAGE_SIZE);
          if (filter?.placeId) query = query.eq('place_id', filter.placeId);
          return after ? query.gt('id', after) : query;
        },
        (row) => row.id,
      );
      // 방문일이 최근인 것부터 정렬하고 사진 주소를 붙입니다.
      return toRecords(rows.sort(byText((row) => row.visited_at, -1)));
    },
    get: getRecord,
    async create(input, id) {
      const { data, error } = await client
        .from('records')
        .upsert({ ...recordPayload(input), ...(id ? { id } : {}) })
        .select('id')
        .single();
      if (error) throw error;
      try {
        // 기록 행을 먼저 만든 뒤(사진 행이 기록 id를 가리킴) 사진을 올립니다.
        await syncPhotos(data.id, input);
      } catch (photoError) {
        // 사진 저장에 실패하면 다시 보낼 때 기록이 중복되지 않도록 되돌립니다.
        await client.from('records').delete().eq('id', data.id);
        throw photoError;
      }
      return getRecord(data.id);
    },
    async update(id, input) {
      const { error } = await client.from('records').update(recordPayload(input)).eq('id', id);
      if (error) throw error;
      // 기록 값을 고친 뒤 사진을 입력과 맞춥니다.
      await syncPhotos(id, input);
      return getRecord(id);
    },
    async remove(id) {
      // 행이 지워지면 경로를 알 수 없어, 지우기 전에 사진 경로부터 읽습니다.
      const { data, error: listError } = await client
        .from('record_photos')
        .select('storage_path')
        .eq('record_id', id);
      if (listError) throw listError;
      const { error } = await client.from('records').delete().eq('id', id);
      if (error) throw error;
      // 행을 먼저 지우고 나서 파일을 지웁니다.
      await removeFiles((data ?? []).map((row) => row.storage_path));
    },
  },
  checklist: {
    async list() {
      const rows = await fetchAllPages<ChecklistRow>(
        (after) => {
          const query = client
            .from('checklist_items')
            .select('id, title, category, checked, position, list_name')
            .order('id')
            .limit(PAGE_SIZE);
          return after ? query.gt('id', after) : query;
        },
        (row) => row.id,
      );
      // DB의 list_name을 앱의 listName으로 바꾸고 position 순으로 정렬합니다.
      return rows
        .sort((a, b) => a.position - b.position)
        .map(({ list_name, ...item }) => ({
          ...item,
          listName: list_name,
        }));
    },
    async upsert(items) {
      const { error } = await client
        .from('checklist_items')
        .upsert(items.map(({ listName, ...item }) => ({ ...item, list_name: listName })));
      if (error) throw error;
    },
    async remove(ids) {
      const { error } = await client.from('checklist_items').delete().in('id', ids);
      if (error) throw error;
    },
  },
  trips: {
    async list() {
      const rows = await fetchAllPages<TripRow>(
        (after) => {
          const query = client
            .from('trips')
            .select('id, title, start_date, end_date, stops, memo')
            .order('id')
            .limit(PAGE_SIZE);
          return after ? query.gt('id', after) : query;
        },
        (row) => row.id,
      );
      // 시작일이 이른 것부터 두고, 시작일 없는 여정은 뒤로 보냅니다.
      return rows.sort(byText((row) => row.start_date)).map(toTrip);
    },
    async save({ id, title, startDate, endDate, stops, memo }) {
      const { data, error } = await client
        .from('trips')
        .upsert({ id, title, start_date: startDate, end_date: endDate, stops, memo })
        .select('id, title, start_date, end_date, stops, memo')
        .single();
      if (error) throw error;
      return toTrip(data as TripRow);
    },
    async remove(id) {
      const { error } = await client.from('trips').delete().eq('id', id);
      if (error) throw error;
    },
  },
  checkins: {
    async list() {
      const rows = await fetchAllPages<CheckInRow>(
        (after) => {
          const query = client.from('checkins').select(CHECKIN_SELECT).order('id').limit(PAGE_SIZE);
          return after ? query.gt('id', after) : query;
        },
        (row) => row.id,
      );
      // 인증한 시각이 이른 순으로 정렬합니다.
      return rows.sort(byText((row) => row.checked_at)).map(toCheckIn);
    },
    // 여행지마다 하나만 남기므로 이미 있으면 새로 쓰지 않고(ignoreDuplicates) 기존 행을 다시 읽어 돌려줍니다.
    async create(checkIn) {
      const { error } = await client.from('checkins').upsert(
        {
          id: checkIn.id,
          catalog_id: checkIn.catalogId,
          checked_at: checkIn.checkedAt,
          latitude: checkIn.latitude,
          longitude: checkIn.longitude,
          distance_km: checkIn.distanceKm,
          method: checkIn.method,
        },
        { onConflict: 'user_id,catalog_id', ignoreDuplicates: true },
      );
      if (error) throw error;
      // 이미 있어 새로 쓰지 않았어도 같은 결과를 돌려주려고 그 여행지의 행을 읽습니다.
      const { data, error: readError } = await client
        .from('checkins')
        .select(CHECKIN_SELECT)
        .eq('catalog_id', checkIn.catalogId)
        .single();
      if (readError) throw readError;
      return toCheckIn(data as CheckInRow);
    },
  },
  search: {
    async places(query) {
      // 외부 지도 API 키는 서버(Edge Function)에만 있어, 앱은 Function을 거쳐 검색합니다.
      const { data, error } = await client.functions.invoke('place-search', { body: { query } });
      if (error) throw error;
      // parse는 모양이 다르면 오류를 던져, 잘못된 응답이 화면까지 가지 않게 합니다.
      return searchResponse.parse(data).results;
    },
    async reverseGeocode(latitude, longitude) {
      const { data, error } = await client.functions.invoke('place-search', {
        body: { latitude, longitude },
      });
      if (error) throw error;
      return reverseResponse.parse(data).address;
    },
  },
};
