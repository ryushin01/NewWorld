// Supabase 환경 변수가 없을 때 쓰는 가상 데이터 백엔드입니다.
// 서버 없이 앱을 체험할 수 있도록 모든 데이터를 이 기기의 저장소(storageAdapter)에 JSON 한 덩어리로 저장합니다.
// 화면은 서버 백엔드와 같은 Backend 모양만 보므로, 어느 쪽인지 몰라도 똑같이 동작합니다.

import { Asset } from 'expo-asset';
import * as Crypto from 'expo-crypto';
import { compressPhoto, photoStore } from '../lib/photo';
import { createRecoveryCode, hashRecoveryCode } from '../lib/recovery-code';
import { storageAdapter } from '../lib/storage';
import { isRecord } from '../lib/stored-json';
import {
  DEMO_PLACES,
  DEMO_RECORDS,
  DEMO_SEARCH,
  MASTER_CHECKINS,
  MASTER_PLACES,
  MASTER_RECORDS,
} from './demo-data';
import { MASTER_NICKNAME, MASTER_USERNAME } from './demo-master';
import type {
  Backend,
  ChecklistItem,
  Photo,
  Place,
  Profile,
  RecordSaveInput,
  Session,
  CheckIn,
  Trip,
  TripRecord,
} from './types';

const STATE_KEY = 'newworld.demo.state';
/** 기기에 저장한 사진의 경로 앞에 붙여, 서버 경로나 앱에 든 사진과 구분합니다. */
const PHOTO_PREFIX = 'demo-photo:';

type UserData = { places: Place[]; records: TripRecord[] };

/** 기기에 저장하는 전체 상태. Map은 JSON으로 바로 못 바꾸므로 [키, 값] 배열로 저장합니다. */
type DemoState = {
  session: Session | null;
  // 이전 버전은 장소와 기록을 계정 구분 없이 저장했습니다. 불러올 때 둘러보기 계정으로 옮깁니다.
  places?: Place[];
  records?: TripRecord[];
  // 회원 id별 장소와 기록
  userData?: [string, UserData][];
  checklists: [string, ChecklistItem[]][];
  trips: [string, Trip[]][];
  checkins?: [string, CheckIn[]][];
  // 아이디별 비밀번호 해시. 원문은 저장하지 않습니다.
  accounts?: [string, DemoAccount][];
  // 회원 id별 프로필. avatar는 사진 보관소의 파일 이름입니다.
  profiles?: [string, StoredProfile][];
  // 새 항목 id에 붙이는 일련번호
  sequence: number;
};

type DemoAccount = {
  // salt: 비밀번호마다 붙이는 무작위 값. 같은 비밀번호라도 해시가 달라집니다.
  salt: string;
  hash: string;
  // 복구 코드 해시. 이전 버전에서 만든 계정에는 없습니다.
  recoveryHash?: string;
  // 복구 코드를 틀린 횟수와 잠금이 풀리는 시각(밀리초)
  failures?: number;
  lockedUntil?: number;
};

/** 복구 코드를 연달아 틀리면 잠가 무작위 대입을 막습니다. 서버(recover-account)와 같은 규칙입니다. */
const MAX_RECOVERY_FAILURES = 5;
const RECOVERY_LOCK_MS = 15 * 60 * 1000;
type StoredProfile = { nickname: string; name: string; avatar: string | null };

/** 둘러보기 계정. 이전 버전에서 쌓인 데이터를 이어 쓰도록 회원 id를 그대로 둡니다. */
const GUEST_USERNAME = 'guest';
const GUEST_SESSION: Session = { userId: 'demo-guest@newworld.demo', username: GUEST_USERNAME };
/** ryushin0(마스터) 계정. 여행지·스탬프·뱃지·코스를 모두 채운 상태로 둘러봅니다(비밀번호 없음). */
const MASTER_SESSION: Session = {
  userId: 'demo-master@newworld.demo',
  username: MASTER_USERNAME,
};
const PRESET_SESSIONS = { guest: GUEST_SESSION, master: MASTER_SESSION } as const;
/** 미리 만들어 둔 두 계정인지. 이 계정들은 탈퇴해도 아이디가 남고 데이터만 처음으로 돌아갑니다. */
const isPreset = (userId: string) =>
  userId === GUEST_SESSION.userId || userId === MASTER_SESSION.userId;
/** 앱에 들어 있는 사진은 사진 보관소 파일과 구분해 이 접두어로 저장합니다(지우지 않음). */
const BUNDLED_PREFIX = 'bundled:';
/** require로 가져온 이미지는 번들러가 숫자 id로 바꿉니다. Asset.fromModule로 실제 주소를 얻습니다. */
const BUNDLED_AVATARS: Record<string, number> = {
  ryushin0: require('~/assets/demo/ryushin0.webp'),
};
const MASTER_PROFILE: StoredProfile = {
  nickname: MASTER_NICKNAME,
  name: '',
  avatar: `${BUNDLED_PREFIX}ryushin0`,
};
/** 프로필 사진의 긴 변(px). 작게 보이는 사진이라 기록 사진보다 많이 줄입니다. */
const AVATAR_EDGE = 512;

/** SHA-256 해시. 데모라 기기 안에서만 쓰며, 서버 모드의 비밀번호는 Supabase Auth가 따로 처리합니다. */
const hashPassword = (salt: string, password: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);

/** iOS는 앱 업데이트 때 저장 폴더 경로가 바뀌므로, 저장한 파일 이름으로 주소를 매번 다시 만듭니다. */
const withPhotoUrls = (record: TripRecord): TripRecord => ({
  ...record,
  photos: record.photos.map((photo) =>
    photo.path.startsWith(PHOTO_PREFIX)
      ? { ...photo, url: photoStore.uriOf(photo.path.slice(PHOTO_PREFIX.length)) }
      : photo,
  ),
});

/** 아래 is… 함수들은 타입 가드입니다. 저장소에서 읽은 값(unknown)이 기대한 모양인지 실제로 검사합니다. */
const hasId = (value: unknown): value is Record<string, unknown> & { id: string } =>
  isRecord(value) && typeof value.id === 'string';

const isTripRecord = (value: unknown) =>
  hasId(value) &&
  typeof value.visitedAt === 'string' &&
  Array.isArray(value.photos) &&
  value.photos.every((photo) => isRecord(photo) && typeof photo.path === 'string');

/** [회원 id, 항목 배열] 한 쌍인지 봅니다. */
const isOwnerEntry = (value: unknown, isItem: (item: unknown) => boolean = hasId) =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === 'string' &&
  Array.isArray(value[1]) &&
  value[1].every(isItem);

/** 뱃지 계산이 날짜로 정렬하므로 여행지와 인증 날짜가 있는 항목만 받습니다. */
const isCheckIn = (value: unknown) =>
  hasId(value) && typeof value.catalogId === 'string' && typeof value.checkedAt === 'string';

/** 배열이 아니면 없는 값(undefined)으로 보고, 형식이 틀린 항목만 골라 버립니다. */
const validItems = <T>(value: unknown, isValid: (item: unknown) => boolean) =>
  Array.isArray(value) ? (value.filter(isValid) as T[]) : undefined;

/** 형식이 틀린 저장값 때문에 앱이 시작되지 못하는 일이 없도록 칸별로 검사합니다. */
const loadState = (): Partial<DemoState> => {
  try {
    const value: unknown = JSON.parse(storageAdapter.getItem(STATE_KEY) ?? '{}');
    if (!isRecord(value)) return {};
    const state = value;
    const stored = isRecord(state.session) ? state.session : null;
    // 이메일로 로그인하던 이전 버전의 세션은 이메일 앞부분을 아이디로 씁니다.
    const username =
      typeof stored?.username === 'string'
        ? stored.username
        : typeof stored?.email === 'string'
          ? stored.email.split('@')[0]
          : null;
    return {
      session:
        typeof stored?.userId === 'string' && username !== null
          ? { userId: stored.userId, username }
          : null,
      places: validItems<Place>(state.places, hasId),
      records: validItems<TripRecord>(state.records, isTripRecord),
      userData: validItems<[string, UserData]>(
        state.userData,
        (entry) =>
          Array.isArray(entry) &&
          typeof entry[0] === 'string' &&
          isRecord(entry[1]) &&
          Array.isArray(entry[1].places) &&
          Array.isArray(entry[1].records),
      )?.map(([userId, data]): [string, UserData] => [
        userId,
        {
          places: data.places.filter(hasId),
          records: data.records.filter(isTripRecord),
        },
      ]),
      checklists: validItems<[string, ChecklistItem[]]>(state.checklists, (entry) =>
        isOwnerEntry(entry),
      ),
      trips: validItems<[string, Trip[]]>(state.trips, (entry) => isOwnerEntry(entry)),
      checkins: validItems<[string, CheckIn[]]>(state.checkins, (entry) =>
        isOwnerEntry(entry, isCheckIn),
      ),
      accounts: validItems<[string, DemoAccount]>(
        state.accounts,
        (entry) =>
          Array.isArray(entry) &&
          typeof entry[0] === 'string' &&
          isRecord(entry[1]) &&
          typeof entry[1].salt === 'string' &&
          typeof entry[1].hash === 'string' &&
          (entry[1].recoveryHash === undefined || typeof entry[1].recoveryHash === 'string'),
      ),
      profiles: validItems<[string, StoredProfile]>(
        state.profiles,
        (entry) =>
          Array.isArray(entry) &&
          typeof entry[0] === 'string' &&
          isRecord(entry[1]) &&
          typeof entry[1].nickname === 'string' &&
          typeof entry[1].name === 'string' &&
          (entry[1].avatar === null || typeof entry[1].avatar === 'string'),
      ),
      sequence: typeof state.sequence === 'number' ? state.sequence : undefined,
    };
    // JSON이 깨졌으면 처음 상태로 시작합니다.
  } catch {
    return {};
  }
};

/** 모듈을 처음 불러올 때 한 번 읽습니다. 이후로는 아래 변수들이 원본이고, 바뀔 때마다 persist로 다시 씁니다. */
const saved = loadState();

let session: Session | null = saved.session ?? null;
/** 지금 로그인한 회원 id. 로그아웃 상태면 빈 문자열입니다. */
const myId = () => session?.userId ?? '';
/** 로그인 상태가 바뀌면 알릴 함수들(auth.subscribe로 등록) */
const listeners = new Set<(session: Session | null) => void>();
/** 지금 상태 전체를 저장합니다. 화면에 보이는 장소·기록은 현재 계정 몫이라 먼저 userData에 되돌려 넣습니다. */
const persist = () => {
  if (activeUserId) userData.set(activeUserId, { places, records });
  const state: DemoState = {
    session,
    userData: [...userData],
    checklists: [...checklists],
    trips: [...trips],
    checkins: [...checkins],
    accounts: [...accounts],
    profiles: [...profiles],
    sequence,
  };
  storageAdapter.setItem(STATE_KEY, JSON.stringify(state));
};

const setSession = (next: Session | null) => {
  switchUser(next?.userId ?? '');
  session = next;
  persist();
  listeners.forEach((listener) => listener(next));
};

/** 예시 장소와 기록은 둘러보기·마스터 계정에만 두고, 가입한 계정은 빈 상태로 시작합니다. */
const freshData = (userId: string): UserData =>
  userId === GUEST_SESSION.userId
    ? { places: [...DEMO_PLACES], records: [...DEMO_RECORDS] }
    : userId === MASTER_SESSION.userId
      ? { places: [...MASTER_PLACES], records: [...MASTER_RECORDS] }
      : { places: [], records: [] };

const userData = new Map<string, UserData>(saved.userData);
// 이전 버전에는 아이디 가입이 없어 저장된 장소와 기록은 모두 둘러보기 데이터였습니다.
if (!saved.userData && (saved.places || saved.records)) {
  userData.set(GUEST_SESSION.userId, {
    places: saved.places ?? [],
    records: saved.records ?? [],
  });
}

/** places·records는 지금 로그인한 계정의 것만 꺼내 둔 작업용 사본입니다. */
let activeUserId = myId();
const dataOf = (userId: string) => {
  const data = userData.get(userId) ?? freshData(userId);
  return { places: data.places, records: data.records.map(withPhotoUrls) };
};
let { places, records } = dataOf(activeUserId);

/** 로그인한 계정이 바뀌면 이전 계정 몫을 되돌려 넣고 새 계정의 장소와 기록을 꺼냅니다. */
const switchUser = (userId: string) => {
  if (userId === activeUserId) return;
  if (activeUserId) userData.set(activeUserId, { places, records });
  activeUserId = userId;
  // let 변수 여러 개에 구조 분해로 다시 넣을 때는 문장 전체를 괄호로 감쌉니다(블록으로 읽히지 않게).
  ({ places, records } = dataOf(userId));
};
let sequence = saved.sequence ?? 1000;
const nextId = () => `demo-${(sequence += 1)}`;

let offline = false;
/** 시뮬레이터에서 끊을 수 없는 네트워크를 대신해 데모 모드의 연결을 끊습니다(E2E가 오프라인 대기열을 시험할 때 씀). */
export const setDemoOffline = (next: boolean) => {
  offline = next;
};
export const isDemoOffline = () => offline;

/** 서버를 흉내 내 조금 기다리고, 끊긴 상태면 실제 fetch와 같은 오류를 던집니다. 그래야 오프라인 대기열이 똑같이 반응합니다. */
const wait = async () => {
  await new Promise((resolve) => setTimeout(resolve, 150));
  if (offline) throw new TypeError('Network request failed');
};

/** 체크리스트·여정·현장 인증은 회원 id별 Map에 둡니다. */
const checklists = new Map<string, ChecklistItem[]>(saved.checklists);
const myChecklist = () => checklists.get(myId()) ?? [];
const trips = new Map<string, Trip[]>(saved.trips);
const checkins = new Map<string, CheckIn[]>(saved.checkins);
/** 마스터 계정은 아직 저장한 인증이 없으면 미리 만든 55곳 인증을 보여 줍니다. */
const myCheckins = () =>
  checkins.get(myId()) ?? (session?.userId === MASTER_SESSION.userId ? MASTER_CHECKINS : []);
const myTrips = () => trips.get(myId()) ?? [];
const accounts = new Map<string, DemoAccount>(saved.accounts);
const profiles = new Map<string, StoredProfile>(saved.profiles);
/** 가입한 계정의 회원 id. 실제 서버처럼 아이디와 다른 값을 씁니다. */
const userIdOf = (username: string) => `demo-${username}`;

const avatarUri = (avatar: string) => {
  if (!avatar.startsWith(BUNDLED_PREFIX)) return photoStore.uriOf(avatar);
  const source = BUNDLED_AVATARS[avatar.slice(BUNDLED_PREFIX.length)];
  // 웹은 번들의 주소, iOS·Android는 앱에 든 파일 주소입니다(오프라인에서도 뜸).
  return source === undefined ? null : Asset.fromModule(source).uri || null;
};

/** 저장된 프로필이 없으면 계정에 맞는 기본 닉네임을 씁니다. */
const toProfile = (saved: StoredProfile | undefined): Profile => {
  const stored = saved ?? (session?.userId === MASTER_SESSION.userId ? MASTER_PROFILE : undefined);
  return {
    nickname:
      stored?.nickname ??
      (session?.username === GUEST_USERNAME ? '둘러보는 여행자' : (session?.username ?? '')),
    name: stored?.name ?? '',
    avatarUrl: stored?.avatar ? avatarUri(stored.avatar) : null,
  };
};
const setMyTrips = (items: Trip[]) => {
  trips.set(myId(), items);
  persist();
};

const setMyChecklist = (items: ChecklistItem[]) => {
  checklists.set(myId(), items);
  persist();
};

/** 장소마다 기록 수와 가장 최근 방문일을 기록 목록에서 다시 셉니다(서버의 place_summaries 뷰와 같은 역할). */
const withStats = (place: Place): Place => {
  const own = records.filter((record) => record.placeId === place.id);
  return {
    ...place,
    recordCount: own.length,
    lastVisitedAt:
      own
        .map((record) => record.visitedAt)
        .sort()
        .at(-1) ?? null,
  };
};

/** 사진 파일을 지우지 못해도 계정 삭제나 프로필 저장은 끝까지 진행합니다. */
const removeAvatar = (name: string) => {
  if (name.startsWith(BUNDLED_PREFIX)) return;
  try {
    photoStore.remove(name);
  } catch {
    // 남은 파일은 다음 정리 때 지웁니다.
  }
};

/** 기기에 저장한 사진만 지웁니다. 앱에 든 사진이나 다른 경로는 건드리지 않습니다. */
const removePhotos = (photos: Photo[]) => {
  for (const photo of photos) {
    if (!photo.path.startsWith(PHOTO_PREFIX)) continue;
    try {
      photoStore.remove(photo.path.slice(PHOTO_PREFIX.length));
    } catch {
      // 파일을 지우지 못해도 데모 동작에는 영향이 없습니다.
    }
  }
};

/** 아이디와 비밀번호가 맞는지 확인하고 그 계정을 돌려줍니다. 틀리면 서버와 같은 영어 오류 문구를 던져, 화면의 오류 번역이 그대로 맞습니다. */
const verifyPassword = async (username: string, password: string) => {
  const account = accounts.get(username);
  if (!account || (await hashPassword(account.salt, password)) !== account.hash) {
    throw new Error('Invalid login credentials');
  }
  return account;
};

const findPlace = (id: string) => {
  const place = places.find((item) => item.id === id);
  if (!place) throw new Error('장소를 찾을 수 없습니다.');
  return withStats(place);
};

const findRecord = (id: string) => {
  const record = records.find((item) => item.id === id);
  if (!record) throw new Error('기록을 찾을 수 없습니다.');
  return record;
};

/** 저장 입력을 기록 한 건으로 만듭니다. 새 사진은 서버 모드와 같은 압축 과정을 거쳐 기기에 저장합니다. */
const toRecord = async (id: string, input: RecordSaveInput): Promise<TripRecord> => {
  const place = findPlace(input.record.placeId);
  // 큰 사진 여러 장을 한꺼번에 풀면 메모리가 치솟으므로 한 장씩 줄입니다.
  const added: Photo[] = [];
  try {
    for (const photo of input.newPhotos) {
      const { bytes, width, height } = await compressPhoto(photo);
      const name = await photoStore.write(bytes);
      added.push({
        id: nextId(),
        path: `${PHOTO_PREFIX}${name}`,
        url: photoStore.uriOf(name),
        width,
        height,
      });
    }
  } catch (error) {
    // 뒤 사진이 실패하면 앞에서 저장한 파일도 지워, 기록 없이 남는 파일이 생기지 않게 합니다.
    removePhotos(added);
    throw error;
  }
  return {
    ...input.record,
    id,
    placeName: place.name,
    placeKind: place.kind,
    photos: [...input.keptPhotos, ...added],
  };
};

export const demoBackend: Backend = {
  mode: 'demo',
  auth: {
    getCachedSession: () => session,
    getSession: async () => session,
    isReady: async () => true,
    subscribe(listener) {
      listeners.add(listener);
      // 구독을 끊는 함수를 돌려줍니다. useEffect 정리 함수에서 부릅니다.
      return () => listeners.delete(listener);
    },
    async signIn(username, password) {
      await wait();
      await verifyPassword(username, password);
      setSession({ userId: userIdOf(username), username });
    },
    async signUp({ username, password, nickname, name }) {
      await wait();
      if (username === GUEST_USERNAME || accounts.has(username)) {
        throw new Error('User already registered');
      }
      const salt = Crypto.randomUUID();
      const recoveryCode = createRecoveryCode();
      accounts.set(username, {
        salt,
        hash: await hashPassword(salt, password),
        recoveryHash: await hashRecoveryCode(recoveryCode),
      });
      profiles.set(userIdOf(username), { nickname, name, avatar: null });
      setSession({ userId: userIdOf(username), username });
      // 복구 코드 원문은 이때 한 번만 화면에 보여 주고, 저장은 해시로만 합니다.
      return { recoveryCode };
    },
    async recover({ username, code, password }) {
      await wait();
      const account = accounts.get(username);
      if (account?.lockedUntil && account.lockedUntil > Date.now()) {
        throw new Error('Recovery locked');
      }
      // 틀리면 실패 횟수를 늘리고, 한도에 닿으면 잠근 뒤 횟수를 0으로 돌립니다.
      if (!account?.recoveryHash || (await hashRecoveryCode(code)) !== account.recoveryHash) {
        if (account) {
          const failures = (account.failures ?? 0) + 1;
          accounts.set(username, {
            ...account,
            failures: failures >= MAX_RECOVERY_FAILURES ? 0 : failures,
            lockedUntil:
              failures >= MAX_RECOVERY_FAILURES ? Date.now() + RECOVERY_LOCK_MS : undefined,
          });
          persist();
        }
        throw new Error('Invalid recovery code');
      }
      // 맞으면 새 비밀번호를 저장하고, 쓴 복구 코드는 버리고 새 코드를 줍니다.
      const salt = Crypto.randomUUID();
      const recoveryCode = createRecoveryCode();
      accounts.set(username, {
        salt,
        hash: await hashPassword(salt, password),
        recoveryHash: await hashRecoveryCode(recoveryCode),
      });
      setSession({ userId: userIdOf(username), username });
      return { recoveryCode };
    },
    async resetRecoveryCode(current) {
      await wait();
      const username = session?.username ?? '';
      const account = await verifyPassword(username, current);
      const recoveryCode = createRecoveryCode();
      accounts.set(username, { ...account, recoveryHash: await hashRecoveryCode(recoveryCode) });
      persist();
      return { recoveryCode };
    },
    async browse(account = 'guest') {
      await wait();
      setSession(PRESET_SESSIONS[account]);
    },
    async signOut() {
      setSession(null);
    },
    async updatePassword(current, next) {
      await wait();
      const username = session?.username ?? '';
      const account = await verifyPassword(username, current);
      const salt = Crypto.randomUUID();
      accounts.set(username, { ...account, salt, hash: await hashPassword(salt, next) });
      persist();
    },
    // 이 계정의 데이터를 모두 지웁니다. 둘러보기·마스터 계정은 처음 예시 데이터로 되돌립니다.
    async deleteAccount() {
      const photos = records.flatMap((record) => record.photos);
      if (isPreset(activeUserId)) userData.set(activeUserId, freshData(activeUserId));
      else userData.delete(activeUserId);
      activeUserId = '';
      places = [];
      records = [];
      checklists.delete(myId());
      trips.delete(myId());
      checkins.delete(myId());
      const avatar = profiles.get(myId())?.avatar;
      if (avatar) removeAvatar(avatar);
      profiles.delete(myId());
      if (session && !isPreset(session.userId)) accounts.delete(session.username);
      setSession(null);
      // 상태를 저장한 뒤에 파일을 지워, 도중에 앱이 꺼져도 기록이 사진을 잃지 않게 합니다.
      removePhotos(photos);
    },
  },
  profile: {
    async get() {
      await wait();
      return toProfile(profiles.get(myId()));
    },
    // avatar가 undefined면 사진을 그대로 두고, null이면 지우고, 값이 있으면 새 사진으로 바꿉니다.
    async update({ nickname, name, avatar }) {
      await wait();
      const userId = myId();
      const previous =
        profiles.get(userId) ?? (userId === MASTER_SESSION.userId ? MASTER_PROFILE : undefined);
      let file = previous?.avatar ?? null;
      if (avatar !== undefined) {
        file = avatar
          ? await photoStore.write((await compressPhoto(avatar, AVATAR_EDGE)).bytes)
          : null;
      }
      // 상태를 저장한 뒤에 이전 사진을 지워, 저장 전에 앱이 꺼져도 사진이 사라지지 않게 합니다.
      profiles.set(userId, { nickname, name, avatar: file });
      persist();
      if (previous?.avatar && previous.avatar !== file) removeAvatar(previous.avatar);
      return toProfile(profiles.get(userId));
    },
  },
  places: {
    async list() {
      await wait();
      return places.map(withStats);
    },
    async get(id) {
      await wait();
      return findPlace(id);
    },
    // id를 받으면 그대로 씁니다. 오프라인에서 미리 정한 id로 다시 보내도 중복되지 않게, 같은 id는 바꿔 넣습니다.
    async create(input, id) {
      await wait();
      const place: Place = {
        ...input,
        id: id ?? nextId(),
        recordCount: 0,
        lastVisitedAt: null,
        createdAt: new Date().toISOString(),
      };
      places = [place, ...places.filter((item) => item.id !== place.id)];
      persist();
      return place;
    },
    // 장소 이름이나 종류가 바뀌면 그 장소의 기록에 복사해 둔 이름·종류도 맞춥니다.
    async update(id, input) {
      await wait();
      places = places.map((place) => (place.id === id ? { ...place, ...input } : place));
      records = records.map((record) =>
        record.placeId === id
          ? { ...record, placeName: input.name, placeKind: input.kind }
          : record,
      );
      persist();
      return findPlace(id);
    },
    // 장소를 지우면 그 장소의 기록과 사진도 함께 지웁니다(서버의 on delete cascade와 같음).
    async remove(id) {
      await wait();
      const photos = records
        .filter((record) => record.placeId === id)
        .flatMap((record) => record.photos);
      places = places.filter((place) => place.id !== id);
      records = records.filter((record) => record.placeId !== id);
      persist();
      removePhotos(photos);
    },
  },
  records: {
    // 최근 방문부터. ISO 날짜 문자열은 글자 순서가 곧 시간 순서입니다.
    async list(filter) {
      await wait();
      return records
        .filter((record) => !filter?.placeId || record.placeId === filter.placeId)
        .sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
    },
    async get(id) {
      await wait();
      return findRecord(id);
    },
    async create(input, id) {
      await wait();
      const record = await toRecord(id ?? nextId(), input);
      records = [record, ...records.filter((item) => item.id !== record.id)];
      persist();
      return record;
    },
    // 남긴 사진 id에 없는 이전 사진은 저장한 뒤에 파일을 지웁니다.
    async update(id, input) {
      await wait();
      const record = await toRecord(id, input);
      const kept = new Set(record.photos.map((photo) => photo.id));
      const dropped = findRecord(id).photos.filter((photo) => !kept.has(photo.id));
      records = records.map((item) => (item.id === id ? record : item));
      persist();
      removePhotos(dropped);
      return record;
    },
    async remove(id) {
      await wait();
      const { photos } = findRecord(id);
      records = records.filter((record) => record.id !== id);
      persist();
      removePhotos(photos);
    },
  },
  checklist: {
    async list() {
      await wait();
      return myChecklist().toSorted((a, b) => a.position - b.position);
    },
    // upsert: 같은 id는 바꾸고 없으면 더합니다.
    async upsert(items) {
      await wait();
      const ids = new Set(items.map((item) => item.id));
      setMyChecklist([...myChecklist().filter((item) => !ids.has(item.id)), ...items]);
    },
    async remove(ids) {
      await wait();
      setMyChecklist(myChecklist().filter((item) => !ids.includes(item.id)));
    },
  },
  trips: {
    async list() {
      await wait();
      return myTrips();
    },
    async save(trip) {
      await wait();
      setMyTrips([trip, ...myTrips().filter((item) => item.id !== trip.id)]);
      return trip;
    },
    async remove(id) {
      await wait();
      setMyTrips(myTrips().filter((item) => item.id !== id));
    },
  },
  checkins: {
    async list() {
      await wait();
      return myCheckins();
    },
    // 여행지마다 인증은 하나만 남깁니다. 이미 있으면 새로 쓰지 않고 기존 것을 돌려줍니다(서버의 고유 제약과 같음).
    async create(checkIn) {
      await wait();
      const existing = myCheckins().find((item) => item.catalogId === checkIn.catalogId);
      if (existing) return existing;
      checkins.set(myId(), [...myCheckins(), checkIn]);
      persist();
      return checkIn;
    },
  },
  search: {
    async places(query) {
      await wait();
      const keyword = query.trim();
      return DEMO_SEARCH.filter(
        (item) => item.name.includes(keyword) || item.address.includes(keyword),
      );
    },
    // 좌표 → 주소. 데모에서는 실제 주소 대신 좌표를 그대로 보여 줍니다.
    async reverseGeocode(latitude, longitude) {
      await wait();
      return `지도에서 선택한 위치 (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
    },
  },
};
