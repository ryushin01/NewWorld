// 앱이 다루는 데이터와 백엔드 계약(Backend)의 타입입니다. 데모·서버·오프라인 백엔드가 모두 이 모양을 지킵니다.

/** 실존 유적인지, 전설·문학 속 공간인지 나눕니다. */
export type PlaceKind = 'real' | 'fantasy';

/** 사용자가 저장한 장소 한 곳 */
export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  address: string;
  latitude: number;
  longitude: number;
  memo: string;
  tags: string[];
  // 앱에 수록된 여행지에서 저장했으면 그 id. 직접 추가한 장소는 null입니다.
  catalogId: string | null;
  // 가고 싶어요 표시
  wishlisted: boolean;
  // 기록 수와 최근 방문일은 서버(뷰)가 세어 주는 값입니다.
  recordCount: number;
  lastVisitedAt: string | null;
  createdAt: string;
};

/** 저장할 때 보내는 칸만 고른 타입(서버가 정하는 id·기록 수 등은 뺌). */
export type PlaceInput = Pick<
  Place,
  | 'name'
  | 'kind'
  | 'address'
  | 'latitude'
  | 'longitude'
  | 'memo'
  | 'tags'
  | 'catalogId'
  | 'wishlisted'
>;

/** 기록에 붙은 사진. path는 저장소 경로(또는 기기 파일 이름), url은 화면에 그리는 주소입니다. */
export type Photo = {
  id: string;
  path: string;
  url: string;
  width: number;
  height: number;
};

/** 아직 업로드하지 않은 기기 안의 사진 */
export type LocalPhoto = {
  uri: string;
  width: number;
  height: number;
  // 기기 사진 보관함의 ID. 같은 사진을 다시 골랐는지 알아보는 데만 씁니다(촬영한 사진은 없음).
  assetId?: string | null;
};

/** 방문 기록 한 건. 장소 이름·종류는 목록에서 바로 보이도록 기록에도 복사해 둡니다. */
export type TripRecord = {
  id: string;
  placeId: string;
  placeName: string;
  placeKind: PlaceKind;
  visitedAt: string;
  title: string;
  memo: string;
  partySize: number | null;
  members: string[];
  // 1~5 감동 별점
  rating: number | null;
  // 여기부터 실존 유적 여행의 칸입니다.
  weather: string;
  temperature: number | null;
  transport: string;
  lodging: string;
  cost: number | null;
  // ISO 4217 세 글자 통화 코드
  currency: string;
  highlights: string;
  // 여기부터 환상 세계 여행의 칸입니다.
  gateway: string;
  encounters: string;
  souvenir: string;
  photos: Photo[];
};

/** Omit은 Pick의 반대로, 고른 칸을 뺀 타입입니다. */
export type RecordInput = Omit<TripRecord, 'id' | 'placeName' | 'placeKind' | 'photos'>;

export type RecordSaveInput = {
  record: RecordInput;
  // 수정할 때 유지할 기존 사진
  keptPhotos: Photo[];
  newPhotos: LocalPhoto[];
};

/** 장소 검색(place-search) 결과 한 건 */
export type SearchResult = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type ChecklistItem = {
  id: string;
  title: string;
  category: string;
  checked: boolean;
  position: number;
  // 여행별로 나눈 목록의 이름
  listName: string;
};

/** 수록 여행지를 순서대로 묶은 여행 계획 */
export type Trip = {
  id: string;
  title: string;
  // YYYY-MM-DD
  startDate: string | null;
  endDate: string | null;
  // 수록 여행지 id의 방문 순서
  stops: string[];
  memo: string;
};

/** 여행지 현장 인증. 회원마다 여행지 한 곳에 하나입니다. */
export type CheckIn = {
  id: string;
  catalogId: string;
  checkedAt: string;
  latitude: number;
  longitude: number;
  // 인증할 때 여행지(환상 세계는 현실의 연고지)까지의 거리
  distanceKm: number;
  // gps: 실제 위치, demo: 데모 모드에서 현장에 있는 것으로 처리
  method: 'gps' | 'demo';
};

/** 로그인은 이메일 없이 아이디로 합니다. */
export type Session = { userId: string; username: string };

/** 데모 입장 계정: 둘러보기(guest)와 모든 여행지를 채운 ryushin0(마스터) */
export type DemoBrowseAccount = 'guest' | 'master';

export type SignUpInput = { username: string; password: string; nickname: string; name: string };

export type RecoverInput = { username: string; code: string; password: string };

/** 비밀번호를 잊었을 때 쓰는 일회용 코드. 원문은 발급할 때 한 번만 돌려주고 해시로만 저장합니다. */
export type RecoveryCodeResult = { recoveryCode: string | null };

export type Profile = {
  // 다른 화면에 보이는 이름
  nickname: string;
  // 본명. MY에서 본인만 봅니다. 비어 있을 수 있습니다.
  name: string;
  avatarUrl: string | null;
};

/** avatar가 undefined면 사진을 그대로 두고, null이면 지웁니다. */
export type ProfileInput = { nickname: string; name: string; avatar?: LocalPhoto | null };

/** 백엔드 계약. 화면은 이 메서드만 부르고, 데모·서버 어느 쪽이 받는지는 모릅니다. */
export type Backend = {
  mode: 'supabase' | 'demo';
  auth: {
    // 네트워크를 기다리지 않고 이 기기에 남은 세션을 돌려줍니다.
    getCachedSession(): Session | null;
    getSession(): Promise<Session | null>;
    // 유효한 토큰으로 서버를 호출할 수 있는지 확인합니다. 만료 토큰 갱신도 시도합니다.
    isReady(): Promise<boolean>;
    subscribe(listener: (session: Session | null) => void): () => void;
    signIn(username: string, password: string): Promise<void>;
    // 가입하면 바로 로그인하고 복구 코드를 돌려줍니다. 코드를 저장하지 못하면 null입니다.
    signUp(input: SignUpInput): Promise<RecoveryCodeResult>;
    // 복구 코드로 비밀번호를 바꾸고 로그인합니다. 쓴 코드는 버리고 새 코드를 돌려줍니다.
    recover(input: RecoverInput): Promise<RecoveryCodeResult>;
    // 지금 비밀번호를 확인한 뒤 복구 코드를 새로 발급합니다.
    resetRecoveryCode(currentPassword: string): Promise<RecoveryCodeResult>;
    // 가입 없이 둘러보는 데모 계정으로 들어갑니다(데모 모드 전용). master는 ryushin0(마스터) 계정입니다.
    browse(account?: DemoBrowseAccount): Promise<void>;
    signOut(): Promise<void>;
    // 메일이 없으므로 로그인한 상태에서 지금 비밀번호를 확인한 뒤 바꿉니다.
    updatePassword(current: string, next: string): Promise<void>;
    deleteAccount(): Promise<void>;
  };
  profile: {
    get(): Promise<Profile>;
    update(input: ProfileInput): Promise<Profile>;
  };
  places: {
    list(): Promise<Place[]>;
    get(id: string): Promise<Place>;
    // id를 주면 그 값으로 만듭니다. 같은 id로 다시 보내도 중복되지 않습니다(오프라인 대기열이 다시 보낼 때).
    create(input: PlaceInput, id?: string): Promise<Place>;
    update(id: string, input: PlaceInput): Promise<Place>;
    remove(id: string): Promise<void>;
  };
  records: {
    list(filter?: { placeId?: string }): Promise<TripRecord[]>;
    get(id: string): Promise<TripRecord>;
    create(input: RecordSaveInput, id?: string): Promise<TripRecord>;
    update(id: string, input: RecordSaveInput): Promise<TripRecord>;
    remove(id: string): Promise<void>;
  };
  checklist: {
    list(): Promise<ChecklistItem[]>;
    // 같은 id가 있으면 덮어씁니다.
    upsert(items: ChecklistItem[]): Promise<void>;
    remove(ids: string[]): Promise<void>;
  };
  trips: {
    list(): Promise<Trip[]>;
    // 같은 id가 있으면 덮어씁니다.
    save(trip: Trip): Promise<Trip>;
    remove(id: string): Promise<void>;
  };
  checkins: {
    list(): Promise<CheckIn[]>;
    // 같은 여행지에 이미 인증했으면 기존 인증을 돌려줍니다.
    create(checkIn: CheckIn): Promise<CheckIn>;
  };
  search: {
    places(query: string): Promise<SearchResult[]>;
    reverseGeocode(latitude: number, longitude: number): Promise<string>;
  };
};
