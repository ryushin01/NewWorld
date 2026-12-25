// 서버 백엔드를 감싸 연결이 끊겨도 읽고 쓸 수 있게 하는 오프라인 계층입니다. 이 파일이 어려운 까닭은 "기다림" 때문입니다.
// - 쓰기는 먼저 보낼함(outbox)에 넣고 한 번에 하나씩 순서대로 보냅니다. 오프라인에 만든 장소에 기록을 붙여도 순서가 지켜집니다.
// - 읽기는 마지막으로 받은 서버 값(snapshot) 위에 아직 못 보낸 변경을 덮어 보여 줍니다(applyOps).
// - 보내기는 한 줄 서기(running)로 겹치지 않게 하고, 계정이 바뀌면 그 계정의 보낼함·사본으로 갈아탑니다.
// 같은 항목을 여러 기기에서 고치면 나중에 도착한 쪽이 남습니다. 동작을 바꿀 때는 offline-backend.test.ts를 먼저 봅니다.

import { isTransientError } from '../lib/errors';
import { withParticle } from '../lib/hangul';
import { isRecord, parseStoredJson } from '../lib/stored-json';
import { withTimeout } from '../lib/timeout';
import type {
  Backend,
  ChecklistItem,
  LocalPhoto,
  Photo,
  Place,
  PlaceInput,
  RecordSaveInput,
  Session,
  CheckIn,
  Trip,
  TripRecord,
} from './types';

/** 보낼함에 둔 사진. 파일은 photoStore에 복사해 두고 이름만 기억합니다(경로는 앱 업데이트로 바뀔 수 있음). */
type QueuedPhoto = { name: string; width: number; height: number };
type QueuedRecord = Omit<RecordSaveInput, 'newPhotos'> & { newPhotos: QueuedPhoto[] };

/** 보낼함에 쌓이는 작업의 종류. type 값으로 구분되는 판별 유니언이라 switch에서 경우마다 칸을 안전하게 읽습니다. */
type OpBody =
  | { type: 'place.create' | 'place.update'; placeId: string; input: PlaceInput }
  | { type: 'place.remove'; placeId: string }
  | { type: 'record.create' | 'record.update'; recordId: string; input: QueuedRecord }
  | { type: 'record.remove'; recordId: string }
  | { type: 'checklist.upsert'; items: ChecklistItem[] }
  | { type: 'checklist.remove'; ids: string[] }
  | { type: 'trip.save'; trip: Trip }
  | { type: 'trip.remove'; tripId: string }
  | { type: 'checkin.create'; checkIn: CheckIn };

/** 작업 본문에 id·화면용 이름(label)·상태를 붙인 것. failed는 서버가 거절해 사용자가 고르기를 기다리는 작업입니다. */
export type OutboxOp = OpBody & {
  id: string;
  label: string;
  status: 'pending' | 'failed';
  error?: string;
};

/** 서버에서 마지막으로 받은 목록. null은 "한 번도 받지 못함"이라 빈 목록([])과 구분합니다. */
type Snapshot = {
  places: Place[] | null;
  records: TripRecord[] | null;
  checklist: ChecklistItem[] | null;
  trips: Trip[] | null;
  checkins: CheckIn[] | null;
};
/** 화면에 보여 줄 값(사본 + 보내지 못한 변경). */
type View = {
  places: Place[];
  records: TripRecord[];
  checklist: ChecklistItem[];
  trips: Trip[];
  checkins: CheckIn[];
};

const EMPTY_SNAPSHOT: Snapshot = {
  places: null,
  records: null,
  checklist: null,
  trips: null,
  checkins: null,
};

/** 아직 올라가지 않은 사진의 id 앞에 붙는 표시입니다. */
const QUEUED_PREFIX = 'queued:';
/** 연결 오류처럼 보이게 하는 메시지(errors.ts의 isTransientError가 알아봅니다). */
const OFFLINE_ERROR = 'Network request failed';
const READY_TIMEOUT = 5000;

/** 같은 id가 있으면 바꾸고 없으면 맨 앞에 더한 새 배열을 돌려줍니다. */
const upsertById = <T extends { id: string }>(list: T[], item: T) =>
  list.some((other) => other.id === item.id)
    ? list.map((other) => (other.id === item.id ? item : other))
    : [item, ...list];

const emptyPlaceStats = { recordCount: 0, lastVisitedAt: null };

/** 통화가 생기기 전에 기기에 저장된 기록은 원화로 봅니다. */
const withCurrency = <T extends { currency?: string }>(record: T) => ({
  ...record,
  currency: record.currency ?? 'KRW',
});

/** 아래 작은 검사 함수들은 기기에 저장된 값(보낼함·사본)이 깨지지 않았는지 확인할 때 씁니다. */
const isString = (value: unknown): value is string => typeof value === 'string';
const hasId = (value: unknown): value is Record<string, unknown> & { id: string } =>
  isRecord(value) && isString(value.id);
const listOf = (value: unknown, check: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(check);

/**
 * 작업 종류마다 화면 계산(applyOps)과 다시 보내기가 읽는 칸이 있는지 확인합니다.
 * Record<OpBody['type'], …>라 새 작업 종류를 더하면 여기에 검사를 빠뜨릴 수 없습니다.
 */
const OP_BODY_CHECKS: Record<OpBody['type'], (op: Record<string, unknown>) => boolean> = {
  'place.create': (op) => isString(op.placeId) && isRecord(op.input),
  'place.update': (op) => isString(op.placeId) && isRecord(op.input),
  'place.remove': (op) => isString(op.placeId),
  'record.create': (op) => isString(op.recordId) && isQueuedRecord(op.input),
  'record.update': (op) => isString(op.recordId) && isQueuedRecord(op.input),
  'record.remove': (op) => isString(op.recordId),
  'checklist.upsert': (op) => listOf(op.items, hasId),
  'checklist.remove': (op) => listOf(op.ids, isString),
  'trip.save': (op) => hasId(op.trip),
  'trip.remove': (op) => isString(op.tripId),
  'checkin.create': (op) => isRecord(op.checkIn) && isString(op.checkIn.catalogId),
};

/**
 * 화면 계산(toRecord·정렬)과 사진 정리가 읽는 칸: 기록의 장소·방문일, 새 사진의 파일 이름, 남길 사진의 id·주소.
 * function 선언은 끌어올려지므로(hoisting) 위의 OP_BODY_CHECKS가 먼저 적혀 있어도 부를 수 있습니다.
 */
function isQueuedRecord(input: unknown) {
  return (
    isRecord(input) &&
    isRecord(input.record) &&
    isString(input.record.placeId) &&
    isString(input.record.visitedAt) &&
    listOf(input.newPhotos, (photo) => isRecord(photo) && isString(photo.name)) &&
    listOf(input.keptPhotos, (photo) => hasId(photo) && isString(photo.url))
  );
}

const isOutboxOp = (op: unknown): op is OutboxOp => {
  if (!isRecord(op) || !isString(op.id) || !isString(op.type)) return false;
  if (op.status !== 'pending' && op.status !== 'failed') return false;
  // 아직 확인 전이라 type을 작업 종류로 단언하고, 바로 다음 줄에서 진짜 열쇠인지(Object.hasOwn) 확인합니다.
  const check = OP_BODY_CHECKS[op.type as OpBody['type']];
  return Object.hasOwn(OP_BODY_CHECKS, op.type) && check(op);
};

/** 저장된 보낼함에서 읽을 수 있는 작업만 남깁니다. 모양이 다른 작업 하나 때문에 로그인이 막히지 않게 합니다. */
const readOutbox = (raw: string | null): OutboxOp[] => {
  const value = parseStoredJson(raw);
  // 배열이 아니면 빈 보낼함으로 시작하고, 항목은 하나씩 걸러 읽을 수 있는 것만 둡니다.
  return Array.isArray(value) ? value.filter(isOutboxOp) : [];
};

/** 칸마다 원소의 모양을 확인합니다. 하나라도 어긋나면 그 칸은 버리고 서버에서 다시 받습니다. */
const SNAPSHOT_ITEM_CHECKS: Record<keyof Snapshot, (item: unknown) => boolean> = {
  places: hasId,
  records: (item) => hasId(item) && isString(item.visitedAt) && isString(item.placeId),
  checklist: hasId,
  trips: hasId,
  checkins: (item) => hasId(item) && isString(item.catalogId),
};

const readSnapshot = (raw: string | null): Snapshot => {
  const value = parseStoredJson(raw);
  // 저장값이 없거나 깨졌으면 '한 번도 받지 못함' 상태로 시작합니다.
  if (!isRecord(value)) return EMPTY_SNAPSHOT;
  // 위에서 모양을 확인했으므로 그 칸을 원래 타입으로 봅니다.
  const list = <T>(key: keyof Snapshot) =>
    listOf(value[key], SNAPSHOT_ITEM_CHECKS[key]) ? (value[key] as T[]) : null;
  return {
    places: list<Place>('places'),
    records: list<TripRecord>('records'),
    checklist: list<ChecklistItem>('checklist'),
    trips: list<Trip>('trips'),
    checkins: list<CheckIn>('checkins'),
  };
};

/** 통화가 없던 때 보낼함에 쌓인 기록 작업에도 원화(KRW)를 채웁니다. */
const withOpCurrency = (op: OutboxOp): OutboxOp =>
  op.type === 'record.create' || op.type === 'record.update'
    ? { ...op, input: { ...op.input, record: withCurrency(op.input.record) } }
    : op;

/**
 * 서버에서 마지막으로 받은 값 위에 아직 올리지 못한 변경을 순서대로 덮어씁니다.
 * 서버 응답에 이미 반영된 변경이 다시 적용되어도 결과가 같아야 합니다(멱등).
 */
const applyOps = (snapshot: Snapshot, ops: OutboxOp[], uriOf: (name: string) => string): View => {
  // 배열을 고치지 않고 새 배열로 바꿔 끼우려고 let으로 둡니다.
  let places = snapshot.places ?? [];
  let records = snapshot.records ?? [];
  let checklist = snapshot.checklist ?? [];
  let trips = snapshot.trips ?? [];
  let checkins = snapshot.checkins ?? [];

  // 보낼함의 기록 입력을 화면용 기록으로 만듭니다. 아직 올리지 않은 사진은 기기 파일 주소로 보여 줍니다.
  const toRecord = (id: string, input: QueuedRecord): TripRecord => {
    // 기록에 보일 장소 이름·종류를 현재 장소 목록에서 찾습니다(없으면 기본값).
    const place = places.find((item) => item.id === input.record.placeId);
    // 아직 올리지 않은 사진은 'queued:' 이름표를 붙여 올라간 사진과 구분합니다.
    const queued: Photo[] = input.newPhotos.map((photo) => ({
      id: `${QUEUED_PREFIX}${photo.name}`,
      path: `${QUEUED_PREFIX}${photo.name}`,
      url: uriOf(photo.name),
      width: photo.width,
      height: photo.height,
    }));
    return {
      ...input.record,
      id,
      placeName: place?.name ?? '',
      placeKind: place?.kind ?? 'real',
      photos: [...input.keptPhotos, ...queued],
    };
  };

  // 쌓인 순서대로 하나씩 덮어, 보낼함의 마지막 상태가 화면에 보이게 합니다.
  for (const op of ops) {
    switch (op.type) {
      // 이미 있으면(다시 적용) 그 위에 덮어, 서버가 센 기록 수 같은 값을 잃지 않습니다.
      case 'place.create': {
        const existing = places.find((item) => item.id === op.placeId);
        places = upsertById(places, {
          ...emptyPlaceStats,
          createdAt: new Date().toISOString(),
          ...existing,
          ...op.input,
          id: op.placeId,
        });
        break;
      }
      // 장소 이름·분류는 기록에도 들어가므로 함께 바꿉니다.
      case 'place.update':
        places = places.map((item) => (item.id === op.placeId ? { ...item, ...op.input } : item));
        records = records.map((item) =>
          item.placeId === op.placeId
            ? { ...item, placeName: op.input.name, placeKind: op.input.kind }
            : item,
        );
        break;
      // 장소를 지우면 그 기록도 지워집니다(DB의 cascade와 같게).
      case 'place.remove':
        places = places.filter((item) => item.id !== op.placeId);
        records = records.filter((item) => item.placeId !== op.placeId);
        break;
      case 'record.create':
      case 'record.update':
        // 새 기록이든 수정이든 같은 id는 바꾸고 없으면 맨 앞에 넣습니다.
        records = upsertById(records, toRecord(op.recordId, op.input));
        break;
      case 'record.remove':
        records = records.filter((item) => item.id !== op.recordId);
        break;
      case 'checklist.upsert':
        // 항목마다 같은 id는 바꾸고 없는 id는 더합니다.
        for (const item of op.items) checklist = upsertById(checklist, item);
        break;
      case 'checklist.remove':
        checklist = checklist.filter((item) => !op.ids.includes(item.id));
        break;
      case 'trip.save':
        trips = upsertById(trips, op.trip);
        break;
      case 'trip.remove':
        trips = trips.filter((item) => item.id !== op.tripId);
        break;
      // 여행지마다 인증은 하나라 이미 있으면 더하지 않습니다.
      case 'checkin.create':
        if (!checkins.some((item) => item.catalogId === op.checkIn.catalogId)) {
          checkins = [...checkins, op.checkIn];
        }
        break;
    }
  }

  // 최근 방문한 기록이 위로 오게 정렬합니다(원본은 복사해 보존).
  const sortedRecords = [...records].sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
  // 기록 목록이 있으면 장소의 기록 수·최근 방문일을 기록에서 다시 셉니다.
  const recountFromRecords = (place: Place) => {
    const own = sortedRecords.filter((record) => record.placeId === place.id);
    return { ...place, recordCount: own.length, lastVisitedAt: own[0]?.visitedAt ?? null };
  };
  // 기록 목록을 받은 적이 없으면 다시 세면 모두 0이 되므로, 서버 값에 새로 만든 기록만 더합니다.
  const addCreatedRecords = (place: Place) => {
    // 아직 못 보낸 '기록 추가' 작업 중 이 장소의 것만 모읍니다.
    const created = ops.filter(
      (op) => op.type === 'record.create' && op.input.record.placeId === place.id,
    );
    if (created.length === 0) return place;
    // 서버 값과 새 기록들의 방문일 중 가장 늦은 날짜(ISO 글자 비교)가 최근 방문일입니다.
    const latest = created
      .map((op) => (op.type === 'record.create' ? op.input.record.visitedAt : ''))
      .reduce((a, b) => (a > b ? a : b), place.lastVisitedAt ?? '');
    return {
      ...place,
      recordCount: place.recordCount + created.length,
      lastVisitedAt: latest || null,
    };
  };
  // 보낼 것이 없으면 서버 값 그대로가 가장 정확합니다.
  const withStats =
    ops.length === 0
      ? places
      : places.map(snapshot.records === null ? addCreatedRecords : recountFromRecords);
  return {
    places: withStats,
    records: sortedRecords,
    checklist: [...checklist].sort((a, b) => a.position - b.position),
    trips,
    checkins,
  };
};

/** 이 작업이 붙잡고 있는 사진 파일 이름들. 작업이 끝나거나 버려지면 지울지 판단합니다. */
const opPhotos = (op: OutboxOp) =>
  op.type === 'record.create' || op.type === 'record.update'
    ? op.input.newPhotos.map((photo) => photo.name)
    : [];

export type SyncState = { online: boolean; ops: OutboxOp[] };

type Deps = {
  storage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
  photos: {
    save(uri: string): Promise<string>;
    uriOf(name: string): string;
    remove(name: string): void;
  };
  newId: () => string;
};

export const createOfflineBackend = (base: Backend, deps: Deps) => {
  // 아래 let 변수들이 이 계층의 상태입니다(함수가 닫아 두는 클로저 변수라 바깥에서 직접 바꿀 수 없음).
  let userId: string | null = null;
  let online = true;
  let ops: OutboxOp[] = [];
  let snapshot: Snapshot = { ...EMPTY_SNAPSHOT };
  let state: SyncState = { online, ops };
  // 지금 돌고 있는 보내기. 있으면 다음 보내기는 끝날 때까지 줄을 섭니다.
  let running: Promise<void> | null = null;
  // 저장 화면이 결과를 기다리는 작업. 백그라운드로 보낸 작업의 결과는 읽을 곳이 없어 남기지 않습니다.
  const waiting = new Set<string>();
  const results = new Map<string, { value?: unknown; error?: unknown }>();
  const stateListeners = new Set<() => void>();
  const syncedListeners = new Set<() => void>();

  // 계정마다 다른 열쇠에 저장해 다른 사람의 변경이 섞이지 않습니다.
  const outboxKeyOf = (id: string | null) => `newworld.outbox.${id}`;
  const snapshotKeyOf = (id: string | null) => `newworld.snapshot.${id}`;
  const outboxKey = () => outboxKeyOf(userId);
  const snapshotKey = () => snapshotKeyOf(userId);

  // 상태 객체를 새로 만들어야 useSyncExternalStore가 바뀐 것을 알아챕니다.
  const publish = () => {
    state = { online, ops };
    stateListeners.forEach((listener) => listener());
  };
  const saveOps = () => {
    // 로그인한 계정이 있을 때만 기기에 저장합니다.
    if (userId) deps.storage.setItem(outboxKey(), JSON.stringify(ops));
    publish();
  };
  const saveSnapshot = () => {
    if (userId) deps.storage.setItem(snapshotKey(), JSON.stringify(snapshot));
  };
  const view = () => applyOps(snapshot, ops, deps.photos.uriOf);

  // 계정이 바뀌면 그 계정의 보낼함과 사본을 기기에서 읽어 바꿔 끼우고, 남은 변경을 보냅니다.
  const setUser = (session: Session | null) => {
    const next = session?.userId ?? null;
    // 같은 계정이면 이미 읽어 둔 상태를 그대로 씁니다.
    if (next === userId) return;
    userId = next;
    const read = (key: string) => (userId ? deps.storage.getItem(key) : null);
    // 새 계정의 기기 저장값을 읽습니다. 깨진 항목은 걸러지고 통화는 채워집니다.
    ops = readOutbox(read(outboxKey())).map(withOpCurrency);
    const saved = readSnapshot(read(snapshotKey()));
    // 기록 사본에도 통화가 없으면 원화로 채웁니다(null이면 그대로 null).
    snapshot = { ...saved, records: saved.records && saved.records.map(withCurrency) };
    publish();
    // void는 보내기가 끝나기를 기다리지 않고 백그라운드로 돌린다는 표시입니다.
    if (userId) void flush();
  };

  // 다른 작업이 아직 쓰는 사진은 남기고 나머지 파일만 지웁니다.
  const removeUnusedPhotos = (names: string[], rest: OutboxOp[] = ops) => {
    // 아직 대기 중인 작업이 쓰는 사진 파일 이름을 모읍니다.
    const used = new Set(rest.flatMap(opPhotos));
    for (const name of names) {
      // 다른 작업이 아직 쓰는 사진은 지우지 않습니다.
      if (used.has(name)) continue;
      try {
        deps.photos.remove(name);
      } catch {
        // 파일을 지우지 못해도 동기화 결과에는 영향이 없습니다.
      }
    }
  };

  // 보낼 때는 저장해 둔 파일 이름을 다시 기기 주소로 바꿔 서버 백엔드가 올릴 수 있게 합니다.
  const toSaveInput = (input: QueuedRecord): RecordSaveInput => ({
    ...input,
    newPhotos: input.newPhotos.map((photo): LocalPhoto => ({
      uri: deps.photos.uriOf(photo.name),
      width: photo.width,
      height: photo.height,
    })),
  });

  // 작업 하나를 진짜 백엔드에 보냅니다. switch가 모든 type을 다뤄 빠진 경우가 있으면 타입 오류가 납니다.
  const execute = (op: OutboxOp): Promise<unknown> => {
    switch (op.type) {
      case 'place.create':
        return base.places.create(op.input, op.placeId);
      case 'place.update':
        return base.places.update(op.placeId, op.input);
      case 'place.remove':
        return base.places.remove(op.placeId);
      case 'record.create':
        return base.records.create(toSaveInput(op.input), op.recordId);
      case 'record.update':
        return base.records.update(op.recordId, toSaveInput(op.input));
      case 'record.remove':
        return base.records.remove(op.recordId);
      case 'checklist.upsert':
        return base.checklist.upsert(op.items);
      case 'checklist.remove':
        return base.checklist.remove(op.ids);
      case 'trip.save':
        return base.trips.save(op.trip);
      case 'trip.remove':
        return base.trips.remove(op.tripId);
      case 'checkin.create':
        return base.checkins.create(op.checkIn);
    }
  };

  // 보낸 변경을 마지막 서버 값에 합쳐, 다음 조회 전에 끊겨도 내용이 사라지지 않게 합니다.
  const mergeSent = (op: OutboxOp, value: unknown) => {
    switch (op.type) {
      // 서버가 돌려준 장소·기록으로 바꿉니다(execute가 unknown을 돌려주므로 작업 종류에 맞는 타입으로 봅니다).
      case 'place.create':
      case 'place.update':
        if (snapshot.places) snapshot.places = upsertById(snapshot.places, value as Place);
        break;
      case 'record.create':
      case 'record.update':
        if (snapshot.records) snapshot.records = upsertById(snapshot.records, value as TripRecord);
        break;
      // 그 밖의 작업은 사본에 그 작업 하나를 적용한 결과를 씁니다.
      default: {
        const applied = applyOps(snapshot, [op], deps.photos.uriOf);
        // 기록 목록이 있으면 applyOps가 다시 센 값(기록 삭제 반영)을 쓰고,
        // 없으면 다시 센 값이 틀리므로 남은 장소는 서버가 준 값을 그대로 둡니다.
        const kept = new Set(applied.places.map((place) => place.id));
        snapshot = {
          places:
            snapshot.places &&
            (snapshot.records
              ? applied.places
              : snapshot.places.filter((place) => kept.has(place.id))),
          records: snapshot.records && applied.records,
          checklist: applied.checklist,
          trips: snapshot.trips && applied.trips,
          checkins: snapshot.checkins && applied.checkins,
        };
      }
    }
    saveSnapshot();
  };

  // 응답을 기다리는 사이 계정이 바뀌었으면, 서버에 올라간 작업을 떠난 계정의 저장된 보낼함에서만 뺍니다.
  // 지금 계정의 보낼함·사본에는 손대지 않아 다른 사람의 데이터가 섞이지 않습니다.
  const dropSentFromStored = (owner: string, sent: OutboxOp) => {
    const stored = deps.storage.getItem(outboxKeyOf(owner));
    // 그 사이 계정이 지워져 보낼함이 없으면 다시 만들지 않습니다.
    if (stored === null) return;
    const rest = readOutbox(stored).filter((op) => op.id !== sent.id);
    deps.storage.setItem(outboxKeyOf(owner), JSON.stringify(rest));
    removeUnusedPhotos(opPhotos(sent), rest);
  };

  const canReachServer = async (force = false) => {
    // 오프라인으로 알려져 있으면 force가 아닌 한 서버에 묻지 않습니다.
    if (!online && !force) return false;
    try {
      // 토큰 갱신은 서버에 닿지 않으면 오래 재시도하므로 화면을 기다리게 하지 않습니다(5초).
      return await withTimeout(base.auth.isReady(), READY_TIMEOUT, false);
    } catch {
      return false;
    }
  };

  // 보낼함의 대기 작업을 앞에서부터 하나씩 보냅니다. 연결 문제면 멈추고(나중에 다시), 서버 거절이면 실패로 표시합니다.
  const runFlush = async (force: boolean) => {
    // 이번 보내기에서 서버에 올린 작업 수입니다. 하나라도 있으면 마지막에 알립니다.
    let sent = 0;
    // 연결되어 있거나 강제로 보내는 동안, 로그인한 계정의 대기 작업을 하나씩 처리합니다.
    while ((online || force) && userId) {
      // 실패로 표시된 작업은 사용자가 고르기 전까지 건너뛰고 대기 중인 것만 앞에서부터 집습니다.
      const next = ops.find((op) => op.status === 'pending');
      // 보낼 작업이 없으면 끝냅니다.
      if (!next) break;
      // 이 작업을 만든 계정입니다. 아래 await 사이에 계정이 바뀌면 결과를 지금 계정에 반영하지 않습니다.
      const owner = userId;
      // 서버에 닿지 않으면 남은 작업은 연결이 돌아온 뒤에 보냅니다.
      if (!(await canReachServer(force))) break;
      // 연결을 확인하는 사이 계정이 바뀌었으면 떠난 계정의 작업을 새 계정의 세션으로 보내지 않습니다.
      if (userId !== owner) break;
      try {
        // 진짜 백엔드에 작업 하나를 보냅니다. 오류는 아래 catch로 갑니다.
        const value = await execute(next);
        // 응답이 계정이 바뀐 뒤에 왔으면 새 계정의 사본에 합치지 않고 멈춥니다.
        if (userId !== owner) {
          dropSentFromStored(owner, next);
          break;
        }
        // 서버에 닿았으므로 연결 상태 보고가 틀렸던 것입니다. 다음 이벤트를 기다리지 않고 바로잡습니다.
        online = true;
        // 보낸 작업은 보낼함에서 뺍니다.
        ops = ops.filter((op) => op.id !== next.id);
        // 보낸 결과를 서버 사본에 합쳐 둡니다.
        mergeSent(next, value);
        // 저장 화면이 기다리는 작업이면 결과를 남겨 write가 읽게 합니다.
        if (waiting.has(next.id)) results.set(next.id, { value });
        // 올라간 사진의 기기 사본은 더 쓰는 작업이 없으면 지웁니다.
        removeUnusedPhotos(opPhotos(next));
        sent += 1;
        saveOps();
      } catch (error) {
        // 계정이 바뀐 뒤의 오류는 지금 계정의 보낼함에 적지 않습니다(그 작업은 떠난 계정에 대기로 남음).
        if (userId !== owner) break;
        // 일시적인 연결 오류는 실패로 표시하지 않고 대기 상태로 둔 채 멈춥니다.
        if (isTransientError(error)) break;
        // 서버가 거절한 오류는 메시지를 남겨 '실패' 작업으로 표시합니다.
        const message = error instanceof Error ? error.message : String(error);
        ops = ops.map((op) =>
          // 'failed'를 글자 타입 그대로 남기려고 as const를 붙입니다(넓은 string이 되지 않게).
          op.id === next.id ? { ...op, status: 'failed' as const, error: message } : op,
        );
        if (waiting.has(next.id)) results.set(next.id, { error });
        saveOps();
      }
    }
    // 한 건이라도 올렸으면 화면이 서버 값을 다시 받도록 알립니다.
    if (sent > 0) syncedListeners.forEach((listener) => listener());
  };

  // force는 기기의 연결 상태 보고를 믿지 않고 실제로 보내 봅니다.
  // 보고가 잘못되어 오프라인으로 남으면 연결 변화 이벤트가 올 때까지 동기화가 멈추기 때문입니다.
  // 실패해도 변경은 대기로 남으므로 손해가 없습니다.
  const flush = async ({ force = false }: { force?: boolean } = {}) => {
    // 한 줄 서기: 앞의 보내기가 끝날 때까지 기다린 뒤 차례를 잡습니다(같은 작업을 두 번 보내지 않게).
    while (running) await running;
    running = runFlush(force).finally(() => {
      running = null;
    });
    return running;
  };

  // 연결되어 있으면 바로 보내 결과를 돌려주고, 끊겨 있으면 큐에 두고 화면용 값(local)을 돌려줍니다.
  // 서버가 거절한 저장은 입력 화면에서 고칠 수 있도록 큐에서 빼고 오류를 던집니다.
  const write = async <T>(body: OpBody, label: string, local: () => T): Promise<T> => {
    // 이 작업을 가리킬 id입니다(결과를 찾고 큐에서 뺄 때 씁니다).
    const id = deps.newId();
    // 본문 유니언과 공통 칸을 합친 객체를 OutboxOp로 봅니다(TypeScript가 유니언의 펼침을 하나로 좁히지 못함).
    ops = [...ops, { ...body, id, label, status: 'pending' } as OutboxOp];
    // 이 작업은 저장 화면이 결과를 기다린다고 표시합니다.
    waiting.add(id);
    let result: { value?: unknown; error?: unknown } | undefined;
    try {
      saveOps();
      await flush();
      // flush가 이 작업을 보냈다면 결과(값 또는 오류)가 있고, 연결이 없어 못 보냈다면 없습니다.
      result = results.get(id);
      // 결과를 읽었든 오류가 났든 기다림 표시와 결과를 지웁니다.
    } finally {
      waiting.delete(id);
      results.delete(id);
    }
    if (result && 'error' in result) {
      // 거절된 작업은 큐에 남기지 않고 빼, 같은 오류가 반복해 올라가지 않게 합니다.
      const failed = ops.find((op) => op.id === id);
      ops = ops.filter((op) => op.id !== id);
      saveOps();
      // 거절된 기록 작업이 들고 있던 사진 파일도 정리합니다.
      if (failed) removeUnusedPhotos(opPhotos(failed));
      throw result.error;
    }
    // 바로 보낸 결과가 있으면 서버 값을, 큐에 남았으면 화면용 값을 돌려줍니다.
    return result ? (result.value as T) : local();
  };

  // 서버에서 새 값을 받되, 끊겨 있으면 마지막 값을 그대로 씁니다.
  // 받은 적도 없고 보낼 변경도 없으면 보여 줄 것이 없으므로 연결 오류를 던져 화면이 다시 시도를 보여 줍니다.
  const refresh = async (key: keyof Snapshot, fetcher: () => Promise<unknown>) => {
    // 요청을 시작한 계정입니다. 응답이 계정이 바뀐 뒤에 오면 새 계정의 사본에 넣지 않습니다.
    const owner = userId;
    // 연결되어 있으면 서버 값을 받아 사본에 덮어씁니다.
    if (await canReachServer()) {
      try {
        const fresh = await fetcher();
        if (userId !== owner) return;
        // [key]는 계산된 속성 이름이라 해당 칸(places, records 등)만 새 값으로 바꿉니다.
        snapshot = { ...snapshot, [key]: fresh };
        saveSnapshot();
        return;
      } catch (error) {
        // 서버가 거절한 오류는 그대로 올려 화면이 보여 줍니다. 연결 오류만 사본으로 버팁니다.
        if (!isTransientError(error)) throw error;
        if (snapshot[key] === null && ops.length === 0) throw error;
        return;
      }
    }
    if (snapshot[key] === null && ops.length === 0) throw new TypeError(OFFLINE_ERROR);
  };

  // 새 사진을 기기 보관소에 복사한 뒤 이름만 보낼함에 둡니다.
  const toQueuedRecord = async (input: RecordSaveInput): Promise<QueuedRecord> => {
    // 새 사진을 기기 보관소에 복사해 둡니다(원본이 지워져도 나중에 올릴 수 있게).
    const saved = await Promise.all(
      input.newPhotos.map(async (photo): Promise<QueuedPhoto> => ({
        name: await deps.photos.save(photo.uri),
        width: photo.width,
        height: photo.height,
      })),
    );
    // 아직 올라가지 않은 사진을 다시 고른 경우: 새 사진으로 다시 보냅니다.
    const requeued = input.keptPhotos
      .filter((photo) => photo.id.startsWith(QUEUED_PREFIX))
      .map((photo) => ({
        name: photo.id.slice(QUEUED_PREFIX.length),
        width: photo.width,
        height: photo.height,
      }));
    return {
      record: input.record,
      keptPhotos: input.keptPhotos.filter((photo) => !photo.id.startsWith(QUEUED_PREFIX)),
      newPhotos: [...requeued, ...saved],
    };
  };

  const notFound = (subject: string) =>
    new Error(`${withParticle(subject, '을/를')} 찾을 수 없습니다.`);

  const backend: Backend = {
    mode: base.mode,
    auth: {
      // 인증은 대부분 그대로 넘기고, 세션을 읽는 곳에서만 계정을 바꿔 끼웁니다.
      ...base.auth,
      getCachedSession() {
        const session = base.auth.getCachedSession();
        if (session) setUser(session);
        return session;
      },
      async getSession() {
        const session = await base.auth.getSession();
        setUser(session);
        return session;
      },
      subscribe: (listener) =>
        base.auth.subscribe((session) => {
          setUser(session);
          listener(session);
        }),
      // 서버·데모 백엔드는 로그아웃을 마치기 전에 구독자에게 알려 userId가 먼저 비므로, 떠나는 계정을 잡아 둡니다.
      async signOut() {
        const departing = userId;
        await base.auth.signOut();
        // 올리지 못한 변경은 다시 로그인할 때 이어서 보내도록 남기고, 서버 사본만 지웁니다.
        if (departing) deps.storage.removeItem(snapshotKeyOf(departing));
        setUser(null);
      },
      // 삭제를 마치기 전에 로그아웃 알림으로 userId와 보낼함이 비므로, 지울 키와 사진을 먼저 잡아 둡니다.
      async deleteAccount() {
        const departing = userId;
        const names = ops.flatMap(opPhotos);
        await base.auth.deleteAccount();
        if (departing) {
          deps.storage.removeItem(outboxKeyOf(departing));
          deps.storage.removeItem(snapshotKeyOf(departing));
        }
        ops = [];
        removeUnusedPhotos(names);
        userId = null;
        snapshot = { ...EMPTY_SNAPSHOT };
        publish();
      },
    },
    places: {
      async list() {
        await refresh('places', () => base.places.list());
        return view().places;
      },
      // 보낼 변경이 있으면 기기 값이 더 새것이므로 먼저 씁니다.
      async get(id) {
        // 사본과 보낼 변경을 합친 화면용 값에서 찾습니다.
        const local = () => view().places.find((place) => place.id === id);
        if (ops.length > 0 && local()) return local() as Place;
        const owner = userId;
        if (await canReachServer()) {
          try {
            // 서버 최신 값을 받습니다. 연결 오류면 아래에서 기기 값으로 이어집니다.
            const fresh = await base.places.get(id);
            // 응답을 기다리는 사이 계정이 바뀌었으면 새 계정의 사본에 넣지 않습니다.
            if (userId !== owner) return fresh;
            // 목록을 받은 적이 없으면 한 건만 든 목록을 만들지 않습니다(전체 목록으로 오인).
            if (snapshot.places) snapshot.places = upsertById(snapshot.places, fresh);
            saveSnapshot();
            return fresh;
          } catch (error) {
            if (!isTransientError(error)) throw error;
          }
        }
        const found = local();
        if (!found) throw notFound('장소');
        return found;
      },
      // id를 기기에서 만들어, 오프라인에서도 그 id로 바로 화면을 열 수 있습니다.
      create(input) {
        const placeId = deps.newId();
        return write(
          { type: 'place.create', placeId, input },
          `장소 추가: ${input.name}`,
          // 방금 큐에 넣은 작업이라 화면용 값에 반드시 있습니다.
          () => view().places.find((place) => place.id === placeId) as Place,
        );
      },
      update(id, input) {
        return write(
          { type: 'place.update', placeId: id, input },
          `장소 수정: ${input.name}`,
          () => view().places.find((place) => place.id === id) as Place,
        );
      },
      async remove(id) {
        // 보낼함 이름표(label)에 쓰려고 지우기 전에 이름을 읽어 둡니다.
        const name = view().places.find((place) => place.id === id)?.name ?? '';
        await write({ type: 'place.remove', placeId: id }, `장소 삭제: ${name}`, () => undefined);
      },
    },
    records: {
      async list(filter) {
        await refresh('records', () => base.records.list());
        const all = view().records;
        return filter?.placeId ? all.filter((record) => record.placeId === filter.placeId) : all;
      },
      async get(id) {
        // 사본과 보낼 변경을 합친 화면용 값에서 찾습니다.
        const local = () => view().records.find((record) => record.id === id);
        // 보낼 변경이 있으면 기기 값이 더 새것이라 서버에 묻지 않고 씁니다.
        if (ops.length > 0 && local()) return local() as TripRecord;
        const owner = userId;
        if (await canReachServer()) {
          try {
            // 서버 최신 값을 받습니다. 연결 오류면 아래에서 기기 값으로 이어집니다.
            const fresh = await base.records.get(id);
            // 응답을 기다리는 사이 계정이 바뀌었으면 새 계정의 사본에 넣지 않습니다.
            if (userId !== owner) return fresh;
            if (snapshot.records) snapshot.records = upsertById(snapshot.records, fresh);
            saveSnapshot();
            return fresh;
          } catch (error) {
            if (!isTransientError(error)) throw error;
          }
        }
        const found = local();
        if (!found) throw notFound('기록');
        return found;
      },
      async create(input) {
        const recordId = deps.newId();
        return write(
          { type: 'record.create', recordId, input: await toQueuedRecord(input) },
          `기록 추가: ${input.record.title || '제목 없음'}`,
          () => view().records.find((record) => record.id === recordId) as TripRecord,
        );
      },
      async update(id, input) {
        return write(
          { type: 'record.update', recordId: id, input: await toQueuedRecord(input) },
          `기록 수정: ${input.record.title || '제목 없음'}`,
          () => view().records.find((record) => record.id === id) as TripRecord,
        );
      },
      async remove(id) {
        // 보낼함 이름표(label)에 쓰려고 지우기 전에 제목을 읽어 둡니다.
        const title = view().records.find((record) => record.id === id)?.title;
        await write(
          { type: 'record.remove', recordId: id },
          `기록 삭제: ${title || '제목 없음'}`,
          () => undefined,
        );
      },
    },
    checklist: {
      async list() {
        await refresh('checklist', () => base.checklist.list());
        return view().checklist;
      },
      async upsert(items) {
        // 한 건이면 제목을, 여러 건이면 개수를 이름표로 씁니다.
        const label =
          items.length === 1
            ? `체크리스트: ${items[0].title}`
            : `체크리스트 ${items.length}개 항목`;
        await write({ type: 'checklist.upsert', items }, label, () => undefined);
      },
      async remove(ids) {
        await write(
          { type: 'checklist.remove', ids },
          `체크리스트 ${ids.length}개 삭제`,
          () => undefined,
        );
      },
    },
    trips: {
      async list() {
        await refresh('trips', () => base.trips.list());
        return view().trips;
      },
      save(trip) {
        return write({ type: 'trip.save', trip }, `여정 저장: ${trip.title}`, () => trip);
      },
      async remove(id) {
        // 보낼함 이름표(label)에 쓰려고 지우기 전에 제목을 읽어 둡니다.
        const title = view().trips.find((trip) => trip.id === id)?.title ?? '';
        await write({ type: 'trip.remove', tripId: id }, `여정 삭제: ${title}`, () => undefined);
      },
    },
    checkins: {
      async list() {
        await refresh('checkins', () => base.checkins.list());
        return view().checkins;
      },
      // 이미 인증한 여행지면 새로 보내지 않고 기존 인증을 돌려줍니다.
      create(checkIn) {
        const existing = view().checkins.find((item) => item.catalogId === checkIn.catalogId);
        if (existing) return Promise.resolve(existing);
        return write({ type: 'checkin.create', checkIn }, '현장 인증', () => checkIn);
      },
    },
    // 프로필은 사진을 올려야 해서 큐에 쌓지 않고 바로 보냅니다.
    profile: base.profile,
    search: base.search,
  };

  // 화면과 앱 계층이 쓰는 동기화 조작판입니다.
  const sync = {
    getState: () => state,
    // 서버에서 전체 목록을 한 번이라도 받아 두었는지. 내보내기가 빠진 자료 없이 만들 수 있는지 확인합니다.
    hasSnapshot: (keys: (keyof Snapshot)[]) => keys.every((key) => snapshot[key] !== null),
    subscribe(listener: () => void) {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },
    // 큐를 비운 뒤 한 건 이상 올렸으면 호출됩니다.
    onSynced(listener: () => void) {
      syncedListeners.add(listener);
      return () => {
        syncedListeners.delete(listener);
      };
    },
    setOnline(next: boolean) {
      // 상태가 같으면 알릴 것도 다시 보낼 것도 없습니다.
      if (next === online) return;
      online = next;
      publish();
      // 연결이 돌아오면 쌓인 변경을 바로 보냅니다.
      if (online) void flush();
    },
    flush,
    // 실패 표시를 지우고 대기로 되돌린 뒤, 연결 상태 보고와 상관없이 바로 다시 보냅니다.
    retry(id: string) {
      ops = ops.map((op) =>
        op.id === id ? { ...op, status: 'pending' as const, error: undefined } : op,
      );
      saveOps();
      return flush({ force: true });
    },
    // 사용자가 포기한 작업은 큐에서 빼고, 그 작업만 쓰던 사진 파일도 정리합니다.
    discard(id: string) {
      const target = ops.find((op) => op.id === id);
      ops = ops.filter((op) => op.id !== id);
      saveOps();
      if (target) removeUnusedPhotos(opPhotos(target));
    },
  };

  return { backend, sync };
};
