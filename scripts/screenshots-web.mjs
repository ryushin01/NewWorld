// README의 어드민 화면(docs/images/admin-*.jpg)과 웹 데모 화면(docs/images/web-*.jpg)을 다시 찍습니다.
// 빌드한 결과물(apps/admin/dist, dist)을 빈 포트에 띄워 헤드리스 Chromium으로 찍으므로 배포된 데모나 외부 연결이 필요 없습니다.
// 사용: pnpm run screenshots:web          (어드민·웹 데모를 빌드한 뒤 모두 찍음)
//       node scripts/screenshots-web.mjs admin|web   (이미 빌드해 둔 것으로 한쪽만)
// iOS 앱 화면은 scripts/screenshots.sh(pnpm run screenshots)가 찍습니다.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const OUT = process.env.SCREENSHOT_DIR ?? 'docs/images';
const only = process.argv[2];
// 시드(가입일·스탬프·그래프)와 오늘의 여행지가 지금 시각을 따르므로 날짜를 고정합니다. 다시 찍어도 같은 화면이 나옵니다.
const NOW = new Date('2026-12-14T03:00:00.000Z');
const QUALITY = 82;

/** 운영체제가 골라 주는 빈 포트. 다른 작업이 쓰는 포트와 겹치지 않습니다. */
const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

/** 서버를 띄우고 응답할 때까지 기다립니다. 끝나면 돌려받은 stop으로 이 프로세스만 끕니다. */
async function serve(command, args, port) {
  const child = spawn(command, args, { stdio: 'ignore' });
  const url = `http://localhost:${port}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`서버가 꺼졌습니다: ${command} ${args.join(' ')}`);
    const ok = await fetch(url).then(
      (response) => response.ok,
      () => false,
    );
    if (ok) return { url, stop: () => child.kill() };
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill();
  throw new Error(`서버가 뜨지 않았습니다: ${url}`);
}

const browser = await chromium.launch();

/** 새 브라우저 컨텍스트(저장소가 빈 첫 방문)로 페이지를 엽니다. */
async function open(viewport, deviceScaleFactor) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(NOW);
  return { context, page };
}

/** 글꼴과 화면에 보이는 사진을 다 받을 때까지 기다립니다(고정 대기 대신 조건 대기). */
async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => {
        const box = image.getBoundingClientRect();
        return box.bottom > 0 && box.top < innerHeight && box.width > 0;
      })
      .every((image) => image.complete && image.naturalWidth > 0),
  );
  // 스크롤·초점 이동 뒤의 그리기가 끝나도록 두 프레임을 기다립니다.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

// ── 어드민(1440×900, 휴대폰 화면은 390×844 배율 2) ─────────────────────────────
async function admin(base) {
  const shot = async (page, name) => {
    await settle(page);
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: QUALITY });
    console.log('저장', name);
  };
  /** 절 제목이 위쪽 막대 아래 gap(px)만큼 떨어진 곳에 오게 스크롤합니다(제목 위의 영문 머리글까지 보이게). */
  const scrollBelowBar = async (heading, gap) => {
    await heading.waitFor();
    await heading.evaluate((node, space) => {
      const bar = document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0;
      window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - bar - space);
    }, gap);
  };
  const enter = async (page) => {
    await page.goto(base);
    await page.getByRole('button', { name: '관리자로 둘러보기' }).waitFor();
  };

  const { context, page } = await open({ width: 1440, height: 900 }, 1);
  await enter(page);
  await shot(page, 'admin-login');
  await page.getByRole('button', { name: '관리자로 둘러보기' }).click();
  await page.getByText('처리 대기 신고').waitFor();
  await shot(page, 'admin-dashboard');
  await scrollBelowBar(page.getByRole('heading', { name: '운영 지표' }), 48);
  await shot(page, 'admin-overview');
  await scrollBelowBar(page.getByRole('heading', { name: '스탬프를 많이 모은 회원' }), 48);
  await shot(page, 'admin-explorers');

  await page.getByRole('button', { name: /전체 메뉴 열기/ }).click();
  await page.getByRole('dialog', { name: '전체 메뉴' }).waitFor();
  await shot(page, 'admin-menu');
  await page.keyboard.press('Escape');

  await page.goto(`${base}/#/destinations`);
  await page.getByRole('heading', { level: 1, name: '여행지' }).waitFor();
  await shot(page, 'admin-destinations');

  // 빈 칸으로 저장해 오류 문구가 붙은 추가 폼
  await page.goto(`${base}/#/destinations/new`);
  await page.getByRole('button', { name: '여행지 추가' }).click();
  await page
    .getByRole('textbox', { name: 'ID (필수)' })
    .and(page.locator('[aria-invalid="true"]'))
    .waitFor();
  await scrollBelowBar(page.getByText('기본 정보').first(), 16);
  await shot(page, 'admin-destination-form');

  await page.goto(`${base}/#/reports`);
  await page.getByRole('button', { name: '그림자여행자의 프로필 사진 신고 처리하기' }).click();
  await page.getByRole('dialog', { name: '신고 처리' }).waitFor();
  await shot(page, 'admin-report-dialog');
  await page.keyboard.press('Escape');

  await page.goto(`${base}/#/users/5eed0001-0000-4000-8000-000000000000`);
  await page.getByRole('heading', { level: 1, name: 'ryushin0' }).waitFor();
  await shot(page, 'admin-user-master');
  await context.close();

  const mobile = await open({ width: 390, height: 844 }, 2);
  await enter(mobile.page);
  await mobile.page.getByRole('button', { name: '관리자로 둘러보기' }).click();
  await mobile.page.getByText('처리 대기 신고').waitFor();
  await mobile.page.goto(`${base}/#/destinations`);
  await mobile.page.getByRole('heading', { level: 1, name: '여행지' }).waitFor();
  await shot(mobile.page, 'admin-mobile-destinations');
  await mobile.context.close();
}

// ── 웹 데모(402×874 배율 2로 찍어 iOS 화면과 같은 506×1100으로 줄임) ───────────────
async function web(base) {
  const work = mkdtempSync(join(tmpdir(), 'newworld-web-shots-'));
  const shot = async (page, name) => {
    await settle(page);
    const png = join(work, `${name}.png`);
    await page.screenshot({ path: png });
    // sips(macOS 기본 도구)로 줄이며 JPG로 바꿉니다. iOS 화면(scripts/screenshots.sh)과 같은 방식입니다.
    execFileSync(
      'sips',
      [
        '-s',
        'format',
        'jpeg',
        '-s',
        'formatOptions',
        String(QUALITY),
        '-z',
        '1100',
        '506',
        png,
        '--out',
        `${OUT}/${name}.jpg`,
      ],
      { stdio: 'ignore' },
    );
    console.log('저장', name);
  };
  /** 데모 인증: 저장 안내가 뜰 때까지 기다린 뒤 축하 창을 닫습니다. */
  const checkIn = async (page, id) => {
    await page.goto(`${base}/destination/${id}`);
    await page.getByRole('button', { name: /데모: 현장에 있는 것으로 인증/ }).click();
    await page.getByText('스탬프를 찍었어요').first().waitFor();
    await page
      .getByText(/인증했어요/)
      .first()
      .waitFor();
  };

  try {
    const { context, page } = await open({ width: 402, height: 874 }, 2);
    await page.goto(base);
    await page.getByRole('button', { name: '둘러보기', exact: true }).waitFor();
    await shot(page, 'web-sign-in');

    await page.getByRole('button', { name: '둘러보기', exact: true }).click();
    await page.getByText('기자 피라미드').first().waitFor();
    // 초성 검색: 'ㅅㅈ' → 카르나크 신전
    await page.getByRole('textbox', { name: '여행지 검색' }).fill('ㅅㅈ');
    await page.getByText('카르나크 신전').first().waitFor();
    await shot(page, 'web-search');

    await page.goto(`${base}/courses`);
    await page.getByText('아더왕의 길').first().waitFor();
    await shot(page, 'web-courses');

    await page.goto(`${base}/timeline`);
    await page.getByText('괴베클리 테페').first().waitFor();
    await shot(page, 'web-timeline');

    // 현장 인증 영역이 보이게 내린 스톤헨지 상세(인증 전)
    await page.goto(`${base}/destination/stonehenge`);
    const demoButton = page.getByRole('button', { name: /데모: 현장에 있는 것으로 인증/ });
    await demoButton.waitFor();
    // 인증 영역이 화면 가운데에 오게 내립니다(두 버튼이 아래 고정 버튼에 가리지 않게).
    await page
      .getByTestId('checkin-panel')
      .evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await shot(page, 'web-checkin');

    // 기록 작성: 제목을 적고 보관함에서 사진 한 장(앱에 들어 있는 여행지 사진)을 붙입니다.
    await page.getByRole('button', { name: '여행 기록 쓰기' }).click();
    await page.getByRole('textbox', { name: '제목' }).fill('바람 부는 평원의 거석');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '보관함에서 추가' }).click();
    await (await chooser).setFiles('assets/destinations/stonehenge.webp');
    await page.getByText('사진 (1/10)').waitFor();
    await shot(page, 'web-record');
    // 저장해 두면 스톤헨지가 여권과 여정에 다녀온 곳으로 나옵니다.
    await page.getByRole('button', { name: '저장하기' }).click();
    await page.getByText('기록을 저장했습니다.').first().waitFor();

    // 세 곳(마추픽추·스톤헨지·아발론)을 인증한 여권
    for (const id of ['machu-picchu', 'stonehenge', 'avalon']) await checkIn(page, id);
    await page.goto(`${base}/passport`);
    await page.getByText('현장 인증 3 ·').first().waitFor();
    await shot(page, 'web-passport');

    // 코스로 만든 여정 상세(기록이 있는 스톤헨지·아발론이 다녀옴으로 표시됨)
    await page.goto(`${base}/courses`);
    await page.getByRole('button', { name: '이 코스로 여정 만들기' }).first().click();
    await page.getByRole('button', { name: '저장하기' }).click();
    await page.waitForURL(/\/trip\/[^/]+$/);
    await page.getByText('4곳 중 2곳 다녀옴').first().waitFor();
    // 저장 알림(토스트)이 제목을 가리므로 사라진 뒤에 찍습니다.
    await page.getByText('여정을 저장했습니다.').first().waitFor({ state: 'hidden' });
    await shot(page, 'web-trip');
    await context.close();

    // ryushin0(마스터)의 가득 찬 여권
    const master = await open({ width: 402, height: 874 }, 2);
    await master.page.goto(base);
    await master.page.getByRole('button', { name: /ryushin0\(마스터\)로 둘러보기/ }).click();
    await master.page.getByText('기자 피라미드').first().waitFor();
    await master.page.goto(`${base}/passport`);
    await master.page.getByText('현장 인증 55 ·').first().waitFor();
    await shot(master.page, 'web-master-passport');
    await master.context.close();
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const servers = [];
try {
  if (only !== 'web') {
    const port = await freePort();
    const server = await serve(
      'node_modules/.bin/vite',
      ['preview', '-c', 'apps/admin/vite.config.mts', '--port', String(port), '--strictPort'],
      port,
    );
    servers.push(server);
    await admin(server.url);
  }
  if (only !== 'admin') {
    const port = await freePort();
    const server = await serve('node', ['scripts/serve-web.mjs', String(port)], port);
    servers.push(server);
    await web(server.url);
  }
} finally {
  for (const server of servers) server.stop();
  await browser.close();
}
