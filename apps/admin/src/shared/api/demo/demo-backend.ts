import { z } from 'zod';
import {
  AdminError,
  adminUserRowSchema,
  badgeSchema,
  courseSchema,
  destinationSchema,
  reportSchema,
  stampSchema,
  type AdminBackend,
  type AdminSession,
  type AdminUser,
} from '../types';
import { createSeed, DEMO_ADMIN_ID, resetNickname, type DemoData } from './seed';

/** 저장 모양(DemoData)이 바뀌면 키를 올려 예전 값을 새 시드로 바꿉니다. */
export const DEMO_STORAGE_KEY = 'newworld-admin.demo.v2';
export const DEMO_SESSION_KEY = 'newworld-admin.demo-session';
const DEMO_SESSION: AdminSession = { name: '데모 관리자', demo: true };

/** 브라우저 저장소에서 읽은 값은 외부 입력이라 시드와 같은 모양인지 Zod로 검사합니다. */
const demoDataSchema = z.object({
  version: z.literal(2),
  seededAt: z.string(),
  authUsers: z.array(z.object({ id: z.string(), email: z.string(), createdAt: z.string() })),
  admins: z.array(z.object({ userId: z.string(), createdAt: z.string() })),
  users: z.array(adminUserRowSchema),
  avatarObjects: z.array(z.object({ name: z.string(), url: z.string() })),
  destinations: z.array(destinationSchema),
  courses: z.array(courseSchema),
  badges: z.array(badgeSchema),
  stamps: z.array(stampSchema),
  reports: z.array(reportSchema),
});

/** 브라우저 저장소를 못 쓰면(사생활 보호 모드 등) 메모리에만 둡니다. 읽기·쓰기 오류도 메모리로 넘깁니다. */
function createStore(storage: Storage | null) {
  const memory = new Map<string, string>();
  return {
    // getItem은 없는 키에 null을 돌려주므로 메모리 쪽도 null로 맞춥니다.
    get: (key: string) => {
      try {
        // 저장소가 있으면 저장소 값을, 없으면 메모리 값을 읽습니다.
        return storage ? storage.getItem(key) : (memory.get(key) ?? null);
      } catch {
        // 저장소 읽기 오류(보안 설정 등)면 메모리에 둔 값으로 대신합니다.
        return memory.get(key) ?? null;
      }
    },
    set: (key: string, value: string) => {
      try {
        // setItem은 용량이 차거나 차단되면 예외를 던집니다.
        if (storage) storage.setItem(key, value);
        else memory.set(key, value);
      } catch {
        // 저장에 실패해도 이번 방문 동안은 메모리로 이어 갑니다.
        memory.set(key, value);
      }
    },
    remove: (key: string) => {
      // 메모리 값은 먼저 지우고, 저장소 값은 지우다 오류가 나도 무시합니다.
      memory.delete(key);
      try {
        storage?.removeItem(key);
      } catch {
        // 지우지 못해도 메모리 값은 지웠습니다.
      }
    },
  };
}

/** localStorage는 이름만 불러도 오류가 날 수 있는 환경(차단된 iframe 등)이 있어 try로 감쌉니다. */
const defaultStorage = (): Storage | null => {
  try {
    // 서버처럼 localStorage가 아예 없는 환경도 null로 처리합니다.
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/**
 * 데모 모드 백엔드. 시드 데이터를 브라우저 저장소에 두고 고칩니다.
 * 서버·CDN 요청이 없어 인터넷이 끊겨도 모든 화면이 돕니다.
 * 테스트는 storage(가짜 저장소)와 now(고정 시각)를 넣어 매번 같은 결과를 얻습니다.
 */
export function createDemoBackend(
  options: { storage?: Storage | null; now?: () => Date } = {},
): AdminBackend {
  // 저장소를 직접 넘기지 않았을 때만 브라우저 저장소를 고릅니다(null을 넘기면 메모리 전용).
  const store = createStore(options.storage === undefined ? defaultStorage() : options.storage);
  // 테스트가 시각을 고정할 수 있게 현재 시각을 함수로 받아 둡니다.
  const now = options.now ?? (() => new Date());

  // 저장된 데이터를 읽고, 없거나 깨졌으면 새 시드를 만들어 저장합니다.
  const load = (): DemoData => {
    const raw = store.get(DEMO_STORAGE_KEY);
    if (raw) {
      // safeParse는 예외 대신 { success } 결과를 돌려줍니다. JSON.parse의 문법 오류는 아래 catch가 받습니다.
      try {
        const parsed = demoDataSchema.safeParse(JSON.parse(raw));
        // 모양이 맞는 저장값만 씁니다.
        if (parsed.success) return parsed.data;
      } catch {
        // 깨진 값은 새 시드로 바꿉니다.
      }
    }
    // 처음이거나 못 쓰는 값이면 새 시드를 만들어 저장하고 돌려줍니다.
    const seed = createSeed(now());
    store.set(DEMO_STORAGE_KEY, JSON.stringify(seed));
    return seed;
  };
  // 데이터 전체를 JSON 문자열로 저장합니다.
  const save = (data: DemoData) => store.set(DEMO_STORAGE_KEY, JSON.stringify(data));
  // 읽기 → 고치기 → 저장을 한 번에 합니다. change 안에서는 data를 직접 바꿔도 됩니다.
  const update = <T>(change: (data: DemoData) => T): T => {
    const data = load();
    const result = change(data);
    // change가 예외를 던지면 여기까지 오지 않아, 실패한 변경은 저장되지 않습니다.
    save(data);
    return result;
  };
  // 현재 시각을 DB처럼 ISO 문자열로 돌려줍니다.
  const stamp = () => now().toISOString();
  // 수정 기록(updated_at·updated_by)은 DB 트리거·기본값처럼 시각과 데모 관리자로 채웁니다.
  const touched = () => ({ updatedAt: stamp(), updatedBy: DEMO_ADMIN_ID });
  // Supabase가 저장소 경로를 서명 주소로 바꾸듯, 데모는 저장소 대역(avatarObjects)의 그림으로 바꿉니다.
  const toUser = (data: DemoData) => {
    // 경로 → 그림 주소를 한 번에 찾도록 Map으로 만듭니다.
    const files = new Map(data.avatarObjects.map((file) => [file.name, file.url]));
    return (row: DemoData['users'][number]): AdminUser => ({
      id: row.id,
      nickname: row.nickname,
      // 사진 경로가 없거나 저장소 대역에 파일이 없으면 사진 없음(null)입니다.
      avatarUrl: row.avatarPath ? (files.get(row.avatarPath) ?? null) : null,
      createdAt: row.createdAt,
    });
  };

  return {
    mode: 'demo',
    // 세션 키가 있으면 로그인한 상태로 봅니다(비밀번호 확인은 없음).
    async getSession() {
      return store.get(DEMO_SESSION_KEY) ? DEMO_SESSION : null;
    },
    // 데모는 비밀번호를 묻지 않고 세션 표시만 남깁니다.
    async signIn() {
      store.set(DEMO_SESSION_KEY, '1');
      // 처음 들어올 때 시드를 미리 만들어 둡니다.
      load();
      return DEMO_SESSION;
    },
    // 세션 표시를 지워 로그아웃합니다.
    async signOut() {
      store.remove(DEMO_SESSION_KEY);
    },
    async listDestinations() {
      return load().destinations;
    },
    // DB의 insert(같은 id면 고유 제약 오류)와 update(없으면 0행)를 흉내 냅니다.
    async saveDestination(input, mode) {
      return update((data) => {
        // 같은 id의 위치입니다. 없으면 -1입니다.
        const index = data.destinations.findIndex((item) => item.id === input.id);
        // 새로 만드는데 같은 id가 이미 있으면 DB 고유 제약 오류와 같이 충돌로 처리합니다.
        if (mode === 'create' && index >= 0)
          throw new AdminError('같은 ID의 여행지가 이미 있습니다.', 'conflict');
        // 고치려는 항목이 없으면 DB의 0행 갱신처럼 없음으로 처리합니다.
        if (mode === 'update' && index < 0)
          throw new AdminError('여행지를 찾을 수 없습니다.', 'not_found');
        const previous = data.destinations[index];
        // 숨김 상태는 폼에서 바꾸지 않으므로 이전 값을 이어받습니다. 새 항목은 목록 맨 앞에 넣습니다.
        const next = { ...input, hidden: previous?.hidden ?? false, ...touched() };
        // 있으면 제자리에서 바꾸고, 없으면 맨 앞에 넣습니다.
        if (index >= 0) data.destinations[index] = next;
        else data.destinations.unshift(next);
        return next;
      });
    },
    async setDestinationHidden(id, hidden) {
      update((data) => {
        const item = data.destinations.find((destination) => destination.id === id);
        // 없는 id면 오류로 알립니다.
        if (!item) throw new AdminError('여행지를 찾을 수 없습니다.', 'not_found');
        // item 객체를 직접 고칩니다: 숨김 값과 수정 기록만 바뀝니다.
        Object.assign(item, { hidden }, touched());
      });
    },
    async listCourses() {
      return load().courses;
    },
    async saveCourse(input, mode) {
      return update((data) => {
        // 같은 id의 위치입니다. 없으면 -1입니다.
        const index = data.courses.findIndex((item) => item.id === input.id);
        // 새로 만드는데 같은 id가 이미 있는 경우입니다.
        if (mode === 'create' && index >= 0)
          throw new AdminError('같은 ID의 코스가 이미 있습니다.', 'conflict');
        // 고치려는 코스가 없는 경우입니다.
        if (mode === 'update' && index < 0)
          throw new AdminError('코스를 찾을 수 없습니다.', 'not_found');
        // 숨김 상태는 이전 값을 이어받고, 새 코스는 목록 맨 앞에 넣습니다.
        const next = { ...input, hidden: data.courses[index]?.hidden ?? false, ...touched() };
        // 있으면 제자리에서 바꾸고, 없으면 맨 앞에 넣습니다.
        if (index >= 0) data.courses[index] = next;
        else data.courses.unshift(next);
        return next;
      });
    },
    async setCourseHidden(id, hidden) {
      update((data) => {
        const item = data.courses.find((course) => course.id === id);
        // 없는 id면 오류로 알립니다.
        if (!item) throw new AdminError('코스를 찾을 수 없습니다.', 'not_found');
        Object.assign(item, { hidden }, touched());
      });
    },
    async listBadges() {
      return load().badges;
    },
    async saveBadge(id, input) {
      return update((data) => {
        const item = data.badges.find((badge) => badge.id === id);
        // 없는 id면 오류로 알립니다.
        if (!item) throw new AdminError('뱃지를 찾을 수 없습니다.', 'not_found');
        // 이름·설명(input)과 수정 기록을 기존 뱃지 객체에 덮어씁니다.
        Object.assign(item, input, touched());
        // 저장소 안 객체를 그대로 넘기지 않고 복사본을 돌려줍니다.
        return { ...item };
      });
    },
    async setBadgeHidden(id, hidden) {
      update((data) => {
        const item = data.badges.find((badge) => badge.id === id);
        // 없는 id면 오류로 알립니다.
        if (!item) throw new AdminError('뱃지를 찾을 수 없습니다.', 'not_found');
        // 숨김 값과 수정 기록만 바뀝니다.
        Object.assign(item, { hidden }, touched());
      });
    },
    async listStamps() {
      return load().stamps;
    },
    // 스탬프 철회는 해당 행을 지웁니다(DB의 delete와 같음).
    async revokeStamp(id) {
      update((data) => {
        // 해당 id만 빼고 새 배열로 바꿉니다.
        data.stamps = data.stamps.filter((item) => item.id !== id);
      });
    },
    // admin_users 보기처럼 최근 가입 순입니다.
    async listUsers() {
      const data = load();
      // sort가 원본을 바꾸지 않도록 복사한 뒤, ISO 문자열은 사전순이 시간순이라 localeCompare로 비교합니다.
      return [...data.users]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(toUser(data));
    },
    async listReports() {
      return load().reports;
    },
    // DB 함수 admin_handle_report와 같은 규칙으로 처리합니다.
    async handleReport(id, action, note) {
      update((data) => {
        const report = data.reports.find((item) => item.id === id);
        // 없는 신고면 오류로 알립니다.
        if (!report) throw new AdminError('신고를 찾을 수 없습니다.', 'not_found');
        // 이미 조치·기각한 신고는 다시 처리하지 못합니다.
        if (report.status !== 'open') throw new AdminError('이미 처리한 신고입니다.', 'conflict');
        // 신고 대상 회원입니다(이미 없을 수도 있음).
        const user = data.users.find((item) => item.id === report.targetId);
        // 닉네임 초기화 조치입니다.
        if (user && action === 'reset_nickname') user.nickname = resetNickname(user.id);
        // DB 함수처럼 저장소 파일은 두고 연결(avatar_path)만 끊습니다.
        if (user && action === 'remove_avatar') user.avatarPath = null;
        // 조치하면 같은 회원·같은 항목에 쌓인 다른 신고도 함께 닫습니다. 기각은 그 신고 하나만 닫습니다.
        const handledAt = stamp();
        for (const item of data.reports) {
          const same =
            item.id === id ||
            (action !== 'dismiss' &&
              item.status === 'open' &&
              item.targetId === report.targetId &&
              item.target === report.target);
          // 이번 처리 대상이 아닌 신고는 건너뜁니다.
          if (!same) continue;
          // 기각이면 dismissed, 조치(닉네임 초기화·사진 내리기)면 resolved로 닫고 처리 기록을 남깁니다.
          item.status = action === 'dismiss' ? 'dismissed' : 'resolved';
          item.resolutionNote = note;
          item.handledAt = handledAt;
          item.handledBy = DEMO_ADMIN_ID;
        }
      });
    },
    // 저장된 값을 새 시드로 덮어써 처음 상태로 되돌립니다.
    async resetDemo() {
      store.set(DEMO_STORAGE_KEY, JSON.stringify(createSeed(now())));
    },
  };
}
