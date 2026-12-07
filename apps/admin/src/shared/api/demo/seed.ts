import { BADGE_CATALOG } from '@catalog/badge-catalog';
import { FANTASY_DESTINATIONS } from '@catalog/catalog-fantasy';
import { REAL_DESTINATIONS } from '@catalog/catalog-real';
import { COURSES } from '@catalog/courses';
import masterAvatarUrl from '@demo-assets/ryushin0.webp';
import {
  MASTER_JOINED_AT,
  MASTER_NICKNAME,
  MASTER_USER_ID,
  MASTER_USERNAME,
  MASTER_VISITS,
} from '@demo-master';
import { demoAvatar, flaggedAvatar } from '../../lib/avatar';
import { seededRandom } from '../../lib/random';
import type { AdminUserRow, Badge, Course, Destination, Report, Stamp } from '../types';

/**
 * 운영 어드민 목데이터의 유일한 원천입니다. 실제 DB(supabase/migrations)의 표와 같은 모양으로 만들고,
 * 데모 백엔드(브라우저 저장소)와 Supabase 시드(`pnpm run db:seed:export` → supabase/seed/admin-demo.sql)가
 * 모두 이 함수의 결과를 씁니다. 여행지·코스·뱃지는 앱 카탈로그(src/entities/destination/model)에서 옵니다.
 * | 키            | DB                                                 |
 * | ------------- | -------------------------------------------------- |
 * | authUsers     | auth.users (아이디 주소만, 비밀번호 없음)          |
 * | admins        | private.admins                                     |
 * | users         | public.profiles → public.admin_users(본명 뺀 보기) |
 * | avatarObjects | storage.objects (avatars 버킷)                     |
 * | destinations  | public.catalog_destinations                        |
 * | courses       | public.catalog_courses                             |
 * | badges        | public.catalog_badges                              |
 * | stamps        | public.checkins                                    |
 * | reports       | public.profile_reports                             |
 */
export type DemoData = {
  version: 2;
  seededAt: string;
  authUsers: AuthUser[];
  admins: AdminRow[];
  users: AdminUserRow[];
  avatarObjects: AvatarObject[];
  destinations: Destination[];
  courses: Course[];
  badges: Badge[];
  stamps: Stamp[];
  reports: Report[];
};

/** auth.users의 한 줄. 로그인은 아이디를 {아이디}@users.newworld.app 주소로 바꿔 합니다. */
export type AuthUser = { id: string; email: string; createdAt: string };
export type AdminRow = { userId: string; createdAt: string };
/**
 * 프로필 사진 파일. name은 버킷 안 경로({user_id}/avatar.jpg), url은 데모가 보여 줄 그림
 * (직접 그린 SVG data URI 또는 번들에 든 마스터 사진)입니다. Supabase 시드는 이것을 JPEG로 바꿔 올립니다.
 */
export type AvatarObject = { name: string; url: string };

const DAY = 24 * 60 * 60 * 1000;
const EMAIL_DOMAIN = 'users.newworld.app';

/** 늘 같은 UUID. 앞 8자리로 종류를 나눠 실제 회원 UUID와 겹치지 않게 합니다(5eed = seed). */
// 종류(16진 4자리)와 순번(16진 12자리)을 UUID v4 모양 자리에 끼워 넣습니다.
const seedUuid = (kind: number, index: number) =>
  `5eed${kind.toString(16).padStart(4, '0')}-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
const USER_KIND = 1;
const STAMP_KIND = 2;
const REPORT_KIND = 3;

/** 데모 관리자. private.admins에 들어 있고, 데모 모드의 처리·수정 기록(updated_by·handled_by)이 이 계정입니다. */
export const DEMO_ADMIN_ID = seedUuid(USER_KIND, 0xad);
export const demoUserId = (index: number) => seedUuid(USER_KIND, index);
export const demoReportId = (index: number) => seedUuid(REPORT_KIND, index);

const NICKNAMES = [
  '아틀란티스찾는중',
  '돌기둥수집가',
  '미궁의실타래',
  '사과의섬',
  '황금도시탐사대',
  '신선놀음',
  '세계의배꼽',
  '저승사자말고여행자',
  '스핑크스의질문',
  '원탁의기사',
  '구름위올림포스',
  '복사꽃마을',
  '초원의유목민',
  '바다건너니라이',
  '거석의평원',
  '앙코르의새벽',
  '룬문자해독가',
  '실크로드낙타',
  '마야달력',
  '샹그릴라가는길',
  '토르의망치',
  '청동거울',
  '두루마리지도',
  '북쪽끝툴레',
];

/** 신고 처리 예시용 회원(닉네임 광고, 거슬리는 사진) */
const FLAGGED = [
  { index: 25, nickname: '광고문의카톡ABC', daysAgo: 3, flagged: false },
  { index: 26, nickname: '그림자여행자', daysAgo: 2, flagged: true },
] as const;

/** 인기 여행지가 생기도록 이 여행지들에 가중치를 둡니다. */
const POPULAR = [
  'giza',
  'stonehenge',
  'machu-picchu',
  'atlantis',
  'avalon',
  'knossos',
  'angkor-wat',
  'olympus',
];

/**
 * 여행지에서 km만큼 angle(라디안) 방향으로 떨어진 인증 위치(앱의 인증 반경 3km 안).
 * 위도 1도는 약 111.32km이고, 경도 1도는 위도가 높을수록 짧아져 cos(위도)를 곱합니다.
 */
const offsetBy = (latitude: number, longitude: number, km: number, angle: number) => {
  const dLat = (km / 111.32) * Math.cos(angle);
  // 극지방에서 0으로 나누지 않도록 아주 작은 값을 바닥으로 둡니다.
  const cos = Math.max(Math.cos((latitude * Math.PI) / 180), 0.01);
  const dLng = (km / (111.32 * cos)) * Math.sin(angle);
  // 소수점 6자리(약 0.1m)까지만 남깁니다.
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  return {
    latitude: round(Math.min(90, Math.max(-90, latitude + dLat))),
    // 경도는 -180~180을 넘으면 반대편으로 돌려 넣습니다.
    longitude: round(((longitude + dLng + 540) % 360) - 180),
  };
};

/** now를 받아 날짜를 "지금으로부터 며칠 전"으로 만듭니다. 테스트는 고정한 now를 넣습니다. */
export function createSeed(now = new Date()): DemoData {
  // 모든 행의 수정 시각(updatedAt)으로 쓰는 시드 생성 시각입니다.
  const at = now.toISOString();
  const nowMs = now.getTime();
  // 밀리초 시각을 DB와 같은 ISO 문자열로 바꿉니다.
  const iso = (ms: number) => new Date(ms).toISOString();
  // 씨앗이 고정이라 언제 만들어도 같은 회원·스탬프·신고가 나옵니다.
  const random = seededRandom(20261127);
  // 목록에서 무작위 하나를 고릅니다. 씨앗이 고정이라 결과도 늘 같습니다.
  const pick = <T>(items: readonly T[]): T => {
    const item = items[Math.floor(random() * items.length)];
    if (item === undefined) throw new Error('빈 목록에서 고를 수 없습니다.');
    return item;
  };

  const destinations: Destination[] = [...REAL_DESTINATIONS, ...FANTASY_DESTINATIONS].map(
    (item) => ({
      id: item.id,
      realm: item.realm,
      lore: item.lore,
      name: item.name,
      originalName: item.originalName,
      tagline: item.tagline,
      group: item.group,
      location: item.location,
      era: item.era,
      latitude: item.latitude,
      longitude: item.longitude,
      overview: item.overview,
      hidden: false,
      updatedAt: at,
      // 시드는 관리자가 고친 것이 아니라 수정자가 없습니다.
      updatedBy: null,
    }),
  );

  const courses: Course[] = COURSES.map((course) => ({
    id: course.id,
    title: course.title,
    summary: course.summary,
    // 카탈로그 원본 배열을 공유하지 않도록 복사합니다.
    stops: [...course.stops],
    hidden: false,
    updatedAt: at,
    updatedBy: null,
  }));

  const badges: Badge[] = BADGE_CATALOG.map((badge) => ({
    id: badge.id,
    name: badge.name,
    description: badge.description,
    tone: badge.tone,
    rule: badge.rule,
    hidden: false,
    updatedAt: at,
    updatedBy: null,
  }));

  // 데모 관리자는 가장 먼저(90일 전) 가입했고, 일반 회원은 최근 60일에 고르게 가입했습니다.
  const adminCreatedAt = iso(nowMs - 90 * DAY);
  const users: AdminUserRow[] = [
    { id: DEMO_ADMIN_ID, nickname: '신세계운영팀', avatarPath: null, createdAt: adminCreatedAt },
  ];
  const avatarObjects: AvatarObject[] = [];
  // 사진 파일을 저장소 대역에 등록하고, 회원 행에 넣을 버킷 경로를 돌려줍니다.
  const avatarFor = (id: string, url: string) => {
    const name = `${id}/avatar.jpg`;
    avatarObjects.push({ name, url });
    return name;
  };
  // ryushin0(마스터): 여행지를 모두 다녀온 계정. 관리자 다음으로 먼저 가입했습니다.
  users.push({
    id: MASTER_USER_ID,
    nickname: MASTER_NICKNAME,
    avatarPath: avatarFor(MASTER_USER_ID, masterAvatarUrl),
    createdAt: MASTER_JOINED_AT,
  });
  // 네 명 중 한 명은 사진 없이 둡니다.
  // 가입일은 60일 전~2일 전에 순서대로 퍼지게 하고, 하루 안에서 무작위로 흩뜨립니다.
  NICKNAMES.forEach((nickname, index) => {
    const id = demoUserId(index + 1);
    users.push({
      id,
      nickname,
      avatarPath: index % 4 === 3 ? null : avatarFor(id, demoAvatar(index, nickname.slice(0, 1))),
      createdAt: iso(
        nowMs - (60 - Math.floor((index / NICKNAMES.length) * 58)) * DAY - random() * DAY,
      ),
    });
  });
  for (const item of FLAGGED) {
    const id = demoUserId(item.index);
    const svg = item.flagged ? flaggedAvatar() : demoAvatar(item.index, item.nickname.slice(0, 1));
    users.push({
      id,
      nickname: item.nickname,
      avatarPath: avatarFor(id, svg),
      createdAt: iso(nowMs - item.daysAgo * DAY),
    });
  }

  // 로그인 아이디: 데모 관리자 demo-admin, 마스터 ryushin0, 회원 n번은 demo01~demo26
  // 회원 id 끝 12자리(16진 순번)를 두 자리 숫자로 바꿔 demoNN 아이디를 만듭니다.
  const handleOf = (id: string) =>
    id === DEMO_ADMIN_ID
      ? 'demo-admin'
      : id === MASTER_USER_ID
        ? MASTER_USERNAME
        : `demo${String(Number.parseInt(id.slice(-12), 16)).padStart(2, '0')}`;
  const authUsers: AuthUser[] = users.map((user) => ({
    id: user.id,
    email: `${handleOf(user.id)}@${EMAIL_DOMAIN}`,
    createdAt: user.createdAt,
  }));
  const admins: AdminRow[] = [{ userId: DEMO_ADMIN_ID, createdAt: adminCreatedAt }];

  // 인증 위치를 계산하려고 여행지를 id로 빨리 찾게 둡니다.
  const byId = new Map(destinations.map((item) => [item.id, item]));
  const ids = destinations.map((item) => item.id);
  const stamps: Stamp[] = [];
  // 마스터는 앱과 같은 방문 목록(demo-master.ts)으로 55곳 스탬프를 모두 갖습니다.
  MASTER_VISITS.forEach((visit, index) => {
    stamps.push({
      id: seedUuid(STAMP_KIND, 0x1000 + index),
      userId: MASTER_USER_ID,
      destinationId: visit.catalogId,
      checkedAt: visit.visitedAt,
      latitude: visit.latitude,
      longitude: visit.longitude,
      distanceKm: visit.distanceKm,
      method: 'gps',
      createdAt: visit.visitedAt,
    });
  });
  // 나머지 회원은 0~8곳을 가입한 뒤 아무 날에 인증했습니다. 45%는 인기 여행지에서 고릅니다.
  for (const user of users) {
    // 관리자와 마스터는 위에서 따로 처리했습니다.
    if (user.id === DEMO_ADMIN_ID || user.id === MASTER_USER_ID) continue;
    // 가입 시각(밀리초). 인증 시각의 하한입니다.
    const joined = new Date(user.createdAt).getTime();
    // 0~8곳입니다.
    const count = Math.floor(random() * 9);
    // 이미 인증한 여행지를 기억해 중복을 막습니다.
    const seen = new Set<string>();
    for (let i = 0; i < count; i += 1) {
      // 45%는 인기 여행지, 나머지는 전체에서 고릅니다.
      const destinationId = random() < 0.45 ? pick(POPULAR) : pick(ids);
      // 같은 여행지는 한 번만 인증합니다(DB의 회원·여행지 고유 제약과 같음).
      if (seen.has(destinationId)) continue;
      seen.add(destinationId);
      const destination = byId.get(destinationId);
      // 카탈로그에 없는 id면 시드가 잘못된 것이라 바로 알립니다.
      if (!destination) throw new Error(`없는 여행지 ${destinationId}`);
      // 가입한 시각과 지금 사이의 무작위 시각입니다.
      const checkedAt = iso(joined + random() * (nowMs - joined));
      // 0~0.9km: 인증 반경(3km) 안의 거리를 m 단위로 둡니다.
      const distanceKm = Math.round(random() * 900) / 1000;
      // 80%는 실제 GPS, 나머지는 데모 인증입니다.
      const method = random() < 0.8 ? 'gps' : 'demo';
      // 여행지 둘레의 무작위 방향(0~360도, 라디안)입니다.
      const angle = random() * 2 * Math.PI;
      stamps.push({
        id: seedUuid(STAMP_KIND, stamps.length + 1),
        userId: user.id,
        destinationId,
        checkedAt,
        // 여행지 좌표에서 거리·방향만큼 떨어진 인증 위치(latitude·longitude)를 펼쳐 넣습니다.
        ...offsetBy(destination.latitude, destination.longitude, distanceKm, angle),
        distanceKm,
        method,
        createdAt: checkedAt,
      });
    }
  }
  // 최근 인증이 위로 오게 정렬합니다(DB 조회와 같은 순서).
  stamps.sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));

  // 신고 한 건을 만드는 도우미. 처리한 신고는 3시간 뒤 데모 관리자가 기각한 것으로 둡니다.
  const report = (
    index: number,
    reporter: number,
    target: number,
    kind: Report['target'],
    reason: string,
    hoursAgo: number,
    status: Report['status'] = 'open',
  ): Report => {
    // 접수 시각: 지금에서 hoursAgo시간 전입니다.
    const created = nowMs - hoursAgo * 60 * 60 * 1000;
    const open = status === 'open';
    return {
      id: demoReportId(index),
      reporterId: demoUserId(reporter),
      targetId: demoUserId(target),
      target: kind,
      reason,
      status,
      // 처리 전에는 처리 메모·시각·처리자가 비어 있습니다.
      resolutionNote: open ? '' : '운영 정책에 맞지 않는 신고라 기각했습니다.',
      createdAt: iso(created),
      handledAt: open ? null : iso(created + 3 * 60 * 60 * 1000),
      handledBy: open ? null : DEMO_ADMIN_ID,
    };
  };
  // 25번은 광고 닉네임, 26번은 거슬리는 사진이라 같은 대상에 신고가 쌓여 있습니다.
  const reports: Report[] = [
    report(1, 3, 25, 'nickname', '닉네임에 광고 연락처를 넣었습니다.', 5),
    report(2, 11, 25, 'nickname', '홍보용 계정 같아요.', 9),
    report(3, 7, 26, 'avatar', '프로필 사진이 불쾌감을 줍니다.', 20),
    report(4, 14, 9, 'nickname', '다른 사람을 흉내 내는 닉네임입니다.', 30),
    report(5, 2, 18, 'avatar', '저작권이 있는 그림 같습니다.', 52),
    report(6, 5, 12, 'nickname', '닉네임이 마음에 들지 않아요.', 120, 'dismissed'),
  ];

  return {
    version: 2,
    seededAt: at,
    authUsers,
    admins,
    users,
    avatarObjects,
    destinations,
    courses,
    badges,
    stamps,
    reports,
  };
}

/** 신고 처리 함수(admin_handle_report)와 같은 규칙으로 초기화한 닉네임입니다(회원 id 끝 4자리). */
// 하이픈을 뺀 UUID의 끝 4자리를 이어 붙입니다.
export const resetNickname = (id: string) => `여행자${id.replaceAll('-', '').slice(-4)}`;
