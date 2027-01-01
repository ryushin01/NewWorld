import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/**
 * 포트폴리오라 외부 서비스가 끊겨도 웹 데모가 내용과 함께 보여야 합니다.
 * localhost 밖으로 나가는 요청을 모두 막고, 그런 요청이 아예 없는지 봅니다.
 * 웹 데모는 Supabase 값 없이 빌드해 늘 데모 모드(가상 데이터, 브라우저 저장)입니다.
 */
const LOCAL = ['localhost', '127.0.0.1'];

async function blockExternal(page: Page): Promise<string[]> {
  const external: string[] = [];
  await page.context().route(
    (url) => !LOCAL.includes(url.hostname),
    async (route) => {
      external.push(route.request().url());
      await route.abort('internetdisconnected');
    },
  );
  return external;
}

/**
 * GitHub Pages는 응답 헤더를 정할 수 없어 CSP·Referrer-Policy를 HTML meta로 넣습니다.
 * meta가 있는지, 그리고 데모를 돌아다니는 동안 CSP에 막힌 것이 없는지 봅니다.
 */
async function watchCsp(page: Page): Promise<string[]> {
  const violations: string[] = [];
  // Chromium은 CSP에 막힌 요청·스크립트·스타일을 콘솔 오류로 알립니다.
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy')) {
      violations.push(`${page.url()}: ${message.text()}`);
    }
  });
  return violations;
}

async function expectSecurityMeta(page: Page) {
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
    'content',
    'strict-origin-when-cross-origin',
  );
}

/**
 * 정해 둔 예외(점검 시 고치지도 묻지도 않음, 2026-12-23): @gorhom/bottom-sheet 라이브러리가 지도 화면의
 * 시트·손잡이에 role="slider"를 aria-valuenow 없이 붙입니다. 앱 코드가 만드는 요소가 아니라 그 두 선택자만 뺍니다.
 * 새로 생긴 위반은 이 목록에 넣어 넘기지 말고 먼저 고칩니다.
 */
const LIBRARY_A11Y_EXCLUDE = ['[aria-label="Bottom Sheet"]', '[aria-label="Bottom sheet handle"]'];

async function expectNoA11yViolations(page: Page) {
  const axe = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
  ]);
  // 배열을 한 번에 넘기면 iframe·shadow DOM 경로로 읽으므로 선택자마다 따로 뺍니다.
  for (const selector of LIBRARY_A11Y_EXCLUDE) axe.exclude(selector);
  const { violations } = await axe.analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

async function enterDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '둘러보기', exact: true }).click();
  await expect(page.getByText('기자 피라미드').first()).toBeVisible({ timeout: 20_000 });
}

/**
 * 웹 데모의 모든 경로를 주소로 바로 엽니다(GitHub Pages처럼 404.html이 같은 앱을 줌).
 * 경로마다 데모 데이터가 담긴 내용이 보이고 axe 위반이 없어야 합니다.
 * 계정 관련 화면(비밀번호·복구 코드)도 데모에서 폼이 뜨는지만 봅니다.
 */
const ROUTES: [path: string, content: string][] = [
  ['/fantasy', '아틀란티스'],
  ['/map', '웹 데모에서는 지도를 표시하지 않습니다'],
  ['/records', '구름이 걷히던 아침'],
  ['/my', '둘러보는 여행자'],
  ['/destination/giza', '고대 7대 불가사의 중 유일하게 남은 곳'],
  ['/destination/atlantis', '하룻밤 만에 가라앉은 해양 제국'],
  ['/courses', '아더왕의 길'],
  ['/timeline', '괴베클리 테페'],
  ['/passport', '기념 뱃지'],
  ['/places', '이름 모를 언덕의 고분'],
  ['/place/p5', '안내판이 없어 찾기 어려움'],
  ['/place/p5/edit', '장소 수정'],
  ['/place/new', '위치 정보가 없습니다'],
  ['/map-pick', '이 위치로 설정'],
  ['/record/r1', '문지기의 집에서 내려다본 전경'],
  ['/record/r2', '배를 젓던 아홉 자매'],
  ['/record/r1/edit', '그날 날씨 불러오기'],
  ['/record/new?placeId=p2', '앙코르 와트 기록'],
  ['/record/new?catalogId=stonehenge', '스톤헨지'],
  ['/trips', '아직 여정이 없습니다'],
  ['/trip/new', '가고 싶어요에서 고르기'],
  ['/search', '이름 모를 언덕의 고분'],
  ['/stats', '자주 간 장소'],
  ['/checklist', '유적 여행 기본 목록으로 시작'],
  ['/sync', '대기 중인 변경이 없습니다'],
  ['/profile-edit', '닉네임'],
  ['/password', '새 비밀번호 확인'],
  ['/recovery-code', '새 코드 발급'],
];

test('외부 요청을 모두 막아도 모든 경로를 바로 열면 데모 데이터와 함께 뜨고 axe 위반이 없다', async ({
  page,
}) => {
  test.setTimeout(ROUTES.length * 15_000);
  const external = await blockExternal(page);
  const cspViolations = await watchCsp(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`));
  // 통계 화면은 올해 기록만 보여 주므로, 해가 바뀌어도 데모 기록이 남도록 시계를 고정한다
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00+09:00'));
  await enterDemo(page);
  await expectSecurityMeta(page);

  for (const [path, content] of ROUTES) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByText(content).first()).toBeVisible({ timeout: 20_000 });
      await expectNoA11yViolations(page);
    });
  }

  expect(external).toEqual([]);
  expect(cspViolations).toEqual([]);
  expect(errors).toEqual([]);
});

test('오프라인에서 날씨는 불러올 수 없다고 알리고, 장소 검색·인증·여정·엽서는 기기 안에서 된다', async ({
  page,
}) => {
  const external = await blockExternal(page);
  // 날씨 요청(connect-src)·엽서 이미지(img-src)도 CSP에 막히지 않아야 합니다.
  const cspViolations = await watchCsp(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await enterDemo(page);

  // 날씨(Open-Meteo): 요청이 끊기면 입력칸은 그대로 두고 연결 뒤 다시 하라고 알립니다.
  await page.goto('/record/r1/edit');
  await page.getByRole('button', { name: '그날 날씨 불러오기' }).click();
  await expect(page.getByText('날씨를 불러오지 못했습니다').first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: '날씨' })).toHaveValue('구름 조금');

  // 장소 검색: 데모는 기기 안의 예시 장소에서 찾습니다(Photon 요청 없음).
  await page.goto('/search');
  await page.getByRole('textbox', { name: '유적지, 도시, 전설의 땅 이름' }).fill('쿠스코');
  await expect(page.getByText('페루 쿠스코주').first()).toBeVisible();
  await expectNoA11yViolations(page);

  // 현장 인증(데모) → 여권에 스탬프가 찍힙니다.
  await page.goto('/destination/giza');
  await page.getByRole('button', { name: /데모: 현장에 있는 것으로 인증/ }).click();
  await expect(page.getByText('스탬프를 찍었어요').first()).toBeVisible();
  await page.goto('/passport');
  await expect(page.getByText('현장 인증 1').first()).toBeVisible();
  await expectNoA11yViolations(page);

  // 코스로 여정 만들기 → 저장 → 여정 상세
  await page.goto('/courses');
  await page.getByRole('button', { name: '이 코스로 여정 만들기' }).first().click();
  await expect(page.getByRole('heading', { name: '여행지 4곳' })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('textbox', { name: '여정 이름, 필수' }).fill('아더왕의 길 걷기');
  await page.getByRole('button', { name: '저장하기' }).click();
  await expect(page).toHaveURL(/\/trip\/[^/]+$/);
  await expect(page.getByText('아더왕의 길 걷기').first()).toBeVisible();
  await expect(page.getByText('스톤헨지').filter({ visible: true }).first()).toBeVisible();
  await expectNoA11yViolations(page);

  // 사진을 붙인 기록 저장: 고른 사진(blob: 주소)을 읽는 요청이 CSP에 막히지 않아야 저장됩니다.
  await page.goto('/destination/stonehenge');
  await page.getByRole('button', { name: '여행 기록 쓰기' }).click();
  await page.getByRole('textbox', { name: '제목' }).fill('바람 부는 평원의 거석');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '보관함에서 추가' }).click();
  await (await chooser).setFiles('assets/destinations/stonehenge.webp');
  await expect(page.getByText('사진 (1/10)')).toBeVisible();
  await page.getByRole('button', { name: '저장하기' }).click();
  await expect(page.getByText('기록을 저장했습니다.').first()).toBeVisible();

  // 엽서 미리보기(사진·글꼴 모두 번들 안)와 공유: 찍은 이미지(data: 주소)를 읽어 내려받습니다.
  await page.goto('/destination/avalon');
  await page.getByRole('button', { name: '엽서' }).click();
  await expect(page.getByRole('button', { name: '엽서 공유' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '엽서 공유' }).click();
  expect((await download).suggestedFilename()).toBe('newworld.jpg');
  await page.getByRole('button', { name: '닫기' }).click();

  // 사용자가 누른 날씨 요청만 나가려다 막혔고, 그 밖의 외부 요청은 없습니다.
  const isWeather = (url: string) => new URL(url).hostname.endsWith('open-meteo.com');
  expect(external.filter(isWeather).length).toBeGreaterThan(0);
  expect(external.filter((url) => !isWeather(url))).toEqual([]);
  expect(cspViolations).toEqual([]);
  expect(errors).toEqual([]);
});

test('ryushin0(마스터)로 둘러보면 여행지·스탬프·뱃지·코스가 모두 채워져 있다', async ({ page }) => {
  const external = await blockExternal(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'ryushin0(마스터)로 둘러보기' }).click();
  await expect(page.getByText('25곳 중 25곳 다녀옴').first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: '환상' }).click();
  await expect(page.getByText('30곳 중 30곳 다녀옴').first()).toBeVisible();

  await page.goto('/passport');
  await expect(page.getByText('현장 인증 55').first()).toBeVisible();
  await expect(page.getByText('기념 뱃지 36/36').first()).toBeVisible();
  await expectNoA11yViolations(page);

  await page.goto('/my');
  await expect(page.getByText('ryushin0').first()).toBeVisible();
  // 프로필 사진은 앱 번들에 들어 있어 오프라인에서도 뜹니다.
  const photo = page.locator('img[src*="ryushin0"]').first();
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expectNoA11yViolations(page);

  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('외부 요청을 모두 막아도 둘러보기로 들어가 모든 탭이 데모 데이터와 함께 열린다', async ({
  page,
}) => {
  const external = await blockExternal(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // 웹에는 도착 알림이 없으므로 expo-notifications를 쓰지 않아야 합니다(쓰면 "지원하지 않음" 경고가 남).
  // 예외 하나: 푸시 토큰 경고는 라이브러리가 불러오는 순간 스스로 등록하는 모듈
  // (expo-notifications/build/DevicePushTokenAutoRegistration.fx.js)이 내므로 앱 코드로 막을 수 없습니다(2026-12-23).
  const notificationWarnings: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (text.includes('[expo-notifications]') && !text.includes('Listening to push token changes'))
      notificationWarnings.push(text);
  });

  await enterDemo(page);
  await expectNoA11yViolations(page);

  for (const [tab, content] of [
    ['환상', '아틀란티스'],
    ['지도', '웹 데모에서는 지도를 표시하지 않습니다'],
    ['기록', null],
    ['MY', null],
  ] as const) {
    await page.getByRole('tab', { name: tab }).click();
    if (content) await expect(page.getByText(content).first()).toBeVisible();
    await expectNoA11yViolations(page);
  }

  // 글꼴도 앱 번들에 들어 있어 외부에서 받지 않습니다.
  expect(await page.evaluate(() => document.fonts.status)).toBe('loaded');
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
  expect(notificationWarnings).toEqual([]);
});

test('현장 인증(데모) 직후 여권을 열면, 기기에 남은 조회 캐시가 인증 전 값이어도 방금 한 인증이 보인다', async ({
  page,
}) => {
  await enterDemo(page);
  await page.goto('/destination/giza');
  const demoButton = page.getByRole('button', { name: /데모: 현장에 있는 것으로 인증/ });
  await expect(demoButton).toBeVisible();
  // 조회 캐시는 1초에 한 번만 기기에 씁니다. 인증 전 목록(빈 목록)이 기기에 쓰일 때까지 기다렸다가 그 값을 잡아 둡니다.
  const findCache = () =>
    page.evaluate(() => {
      const key = Object.keys(localStorage).find((name) => name.includes('newworld.query-cache'));
      const value = key ? localStorage.getItem(key) : null;
      return key && value?.includes('"checkins"') ? { key, value } : null;
    });
  await expect.poll(findCache).not.toBeNull();
  const before = await findCache();
  await demoButton.click();
  await expect(page.getByText('스탬프를 찍었어요').first()).toBeVisible();
  // 인증 뒤의 캐시가 기기에 쓰이기 전에 화면을 옮긴 상황: 기기의 캐시를 인증 전 값으로 되돌리고 곧바로 여권을 엽니다.
  await page.evaluate((cache) => cache && localStorage.setItem(cache.key, cache.value), before);
  await page.goto('/passport');
  await expect(page.getByText('현장 인증 1 ·').first()).toBeVisible();
});

/**
 * 웹에서 당길 수 없는 키보드·마우스는 '새로 고침' 버튼이 같은 일을 합니다(키보드로도 누를 수 있어야 함).
 * 데모 데이터는 브라우저 안에 있어 외부 연결 없이도 다시 불러와집니다.
 */
test('외부 요청을 모두 막아도 새로 고침 버튼이 데이터를 다시 불러오고 결과를 status로 알린다', async ({
  page,
}) => {
  const external = await blockExternal(page);
  await enterDemo(page);

  for (const [path, content] of [
    ['/records', '구름이 걷히던 아침'],
    ['/passport', '기념 뱃지'],
    ['/destination/giza', '고대 7대 불가사의 중 유일하게 남은 곳'],
  ] as const) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByText(content).first()).toBeVisible({ timeout: 20_000 });
      const button = page.getByRole('button', { name: '새로 고침' });
      // 키보드 초점을 받고 Enter로 눌립니다.
      await button.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('status').filter({ hasText: '새로 고쳤습니다.' })).toBeAttached();
      // 새로 고친 뒤에도 내용이 그대로 보이고 버튼을 다시 누를 수 있습니다.
      await expect(page.getByText(content).first()).toBeVisible();
      await expect(button).not.toHaveAttribute('aria-busy', 'true');
      await expectNoA11yViolations(page);
    });
  }
  expect(external).toEqual([]);
});

/** 손가락 하나로 화면 가운데를 아래(또는 위)로 끕니다. 손을 떼기 전에 `whileDown`을 부릅니다. */
async function drag(page: Page, dy: number, whileDown?: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  const size = page.viewportSize();
  const x = (size?.width ?? 400) / 2;
  const from = dy > 0 ? 320 : 620;
  const point = (y: number) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
  for (let step = 1; step <= 10; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(from + (dy * step) / 10),
    });
  }
  await whileDown?.();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/**
 * 휴대폰 브라우저에서는 화면을 아래로 당겨도 새로 고쳐집니다(react-native-web의 RefreshControl은 당김을 처리하지 않아 직접 만듦).
 * 목록(FlashList)·스크롤 화면(ScrollView)·사진 위에 뜬 버튼 화면에서 당김이 버튼과 같은 일을 하는지 봅니다.
 */
test('외부 요청을 모두 막아도 터치로 당기면 새로 고치고 결과를 status로 알린다', async ({
  page,
}) => {
  const external = await blockExternal(page);
  await enterDemo(page);

  await test.step('탭을 옮긴 뒤(앞 탭 화면이 남아 있음)에는 보이는 탭만 당겨진다', async () => {
    await page.getByRole('tab', { name: '기록' }).click();
    await expect(page.getByText('구름이 걷히던 아침').first()).toBeVisible();
    await drag(page, 240, async () =>
      expect(page.locator('[data-pull-indicator="pulling"]')).toHaveCount(1),
    );
    await expect(page.getByRole('status').filter({ hasText: '새로 고쳤습니다.' })).toHaveCount(1);
  });

  for (const [path, content] of [
    ['/records', '구름이 걷히던 아침'],
    ['/passport', '기념 뱃지'],
    ['/destination/giza', '고대 7대 불가사의 중 유일하게 남은 곳'],
  ] as const) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByText(content).first()).toBeVisible({ timeout: 20_000 });
      const done = page.getByRole('status').filter({ hasText: '새로 고쳤습니다.' });
      // 지금 보이는 화면의 진행 표시만 움직입니다(탭에 남은 다른 화면은 그대로).
      const pulling = page.locator('[data-pull-indicator="pulling"]');

      // 임계 거리에 못 미치게 당겼다 놓으면 새로 고치지 않습니다.
      await drag(page, 60, async () => expect(pulling).toHaveCount(1));
      await expect(pulling).toHaveCount(0);
      await expect(done).toHaveCount(0);

      await drag(page, 240, async () => expect(pulling).toHaveCount(1));
      await expect(done).toBeAttached();
      await expect(page.locator('[data-pull-indicator="refreshing"]')).toHaveCount(0);
      await expect(page.getByText(content).first()).toBeVisible();
      await expectNoA11yViolations(page);
    });
  }
  expect(external).toEqual([]);
});

test('스크롤이 맨 위가 아니거나 마우스 휠로 넘겨 올리면 새로 고치지 않는다', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/passport');
  await expect(page.getByText('기념 뱃지').first()).toBeVisible({ timeout: 20_000 });
  const status = page.getByRole('status').filter({ hasText: /새로 고/ });

  // 마우스 휠·트랙패드로 맨 위에서 더 올려도 당김이 아닙니다.
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, -600);
  await expect(page.locator('[data-pull-indicator="pulling"]')).toHaveCount(0);

  // 화면을 내린 뒤에는 아래로 끌어도 스크롤만 올라갑니다.
  await drag(page, -300);
  await expect
    .poll(() =>
      page.evaluate(() => [...document.querySelectorAll('*')].some((el) => el.scrollTop > 0)),
    )
    .toBe(true);
  await drag(page, 120, async () =>
    expect(page.locator('[data-pull-indicator="pulling"]')).toHaveCount(0),
  );
  await expect(status).toHaveCount(0);
});
