// 마이그레이션을 실제 Postgres(PGlite)에 적용하고 사용자 간 데이터 격리를 검사합니다.
// auth·storage 스키마는 Supabase가 제공하므로 필요한 부분만 대역으로 만듭니다.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';

const db = new PGlite();
await db.exec(`
  create role authenticated nologin;
  create role service_role nologin;
  create role anon nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to authenticated;
  grant execute on function auth.uid() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select string_to_array(name, '/') $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant all on storage.objects to authenticated;
  grant execute on function storage.foldername(text) to authenticated;
  insert into auth.users values ('${A}'), ('${B}');
`);
const migrations = new URL('../migrations/', import.meta.url);
for (const file of readdirSync(migrations).sort()) {
  await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
}
await db.exec(`
  grant usage on schema public to authenticated, service_role;
  grant all on all tables in schema public to authenticated;
  grant usage on schema private to service_role;
  grant all on all tables in schema private to service_role;
`);

const asService = async (sql, params) => {
  await db.exec('reset role; set role service_role;');
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
};

const as = async (uid, sql, params) => {
  await db.exec(`reset role; set test.uid = '${uid}'; set role authenticated;`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
};
const insertPlace = (uid, name) =>
  as(
    uid,
    `insert into public.places (name, kind, latitude, longitude) values ($1, 'real', 34, 127) returning id`,
    [name],
  );

const placeA = (await insertPlace(A, 'A의 포인트')).rows[0].id;

test('다른 사용자의 장소는 보이지 않고 수정·삭제되지 않습니다', async () => {
  assert.equal((await as(B, 'select * from public.places')).rows.length, 0);
  assert.equal((await as(B, 'select * from public.place_summaries')).rows.length, 0);
  await as(B, `update public.places set name = '탈취' where id = $1`, [placeA]);
  await as(B, 'delete from public.places where id = $1', [placeA]);
  const { rows } = await as(A, 'select name from public.places where id = $1', [placeA]);
  assert.equal(rows[0].name, 'A의 포인트');
});

test('다른 사용자의 장소에 기록을 붙일 수 없습니다', async () => {
  await assert.rejects(
    as(B, 'insert into public.records (place_id) values ($1)', [placeA]),
    /row-level security/,
  );
});

test('소유자를 다른 사용자로 지정해 넣을 수 없습니다', async () => {
  await assert.rejects(
    as(
      B,
      `insert into public.places (user_id, name, kind, latitude, longitude) values ($1, 'x', 'real', 1, 1)`,
      [A],
    ),
    /row-level security/,
  );
});

test('장소 요약에 기록 수와 최근 방문일이 반영되고, 장소를 지우면 기록과 사진도 지워집니다', async () => {
  const { rows } = await as(A, 'insert into public.records (place_id) values ($1) returning id', [
    placeA,
  ]);
  await as(
    A,
    `insert into public.record_photos (record_id, storage_path, width, height) values ($1, 'p/1.jpg', 1, 1)`,
    [rows[0].id],
  );
  const summary = await as(
    A,
    'select record_count, last_visited_at from public.place_summaries where id = $1',
    [placeA],
  );
  assert.equal(summary.rows[0].record_count, 1);
  assert.ok(summary.rows[0].last_visited_at);
  await as(A, 'delete from public.places where id = $1', [placeA]);
  assert.equal((await as(A, 'select * from public.record_photos')).rows.length, 0);
});

test('값 범위 제약을 위반하면 거부합니다', async () => {
  await assert.rejects(
    as(A, `insert into public.places (name, kind, latitude, longitude) values ('x', 'cafe', 1, 1)`),
    /check/,
  );
  await assert.rejects(
    as(
      A,
      `insert into public.places (name, kind, latitude, longitude) values ('x', 'real', 91, 1)`,
    ),
    /check/,
  );
});

test('사진 저장소는 본인 폴더만 접근할 수 있습니다', async () => {
  await as(
    A,
    `insert into storage.objects (bucket_id, name) values ('record-photos', '${A}/r/1.jpg')`,
  );
  await assert.rejects(
    as(A, `insert into storage.objects (bucket_id, name) values ('record-photos', '${B}/r/1.jpg')`),
    /row-level security/,
  );
  assert.equal((await as(B, 'select * from storage.objects')).rows.length, 0);
  assert.equal((await as(A, 'select * from storage.objects')).rows.length, 1);
});

test('체크리스트는 본인 항목만 보이고 다른 계정의 항목을 덮어쓸 수 없습니다', async () => {
  const id = '00000000-0000-0000-0000-0000000000c1';
  await as(A, `insert into public.checklist_items (id, title) values ('${id}', '구명조끼')`);
  assert.equal((await as(A, 'select * from public.checklist_items')).rows.length, 1);
  assert.equal((await as(B, 'select * from public.checklist_items')).rows.length, 0);
  await assert.rejects(
    as(
      B,
      `insert into public.checklist_items (id, title) values ('${id}', '탈취')
       on conflict (id) do update set title = excluded.title`,
    ),
  );
  assert.equal((await as(A, 'select title from public.checklist_items')).rows[0].title, '구명조끼');
});

test('체크리스트 항목은 기본 목록에 들어가고 목록 이름은 길이 제한이 있습니다', async () => {
  const { rows } = await as(
    A,
    `insert into public.checklist_items (title) values ('릴') returning list_name`,
  );
  assert.equal(rows[0].list_name, '기본');
  await assert.rejects(
    as(A, `insert into public.checklist_items (title, list_name) values ('릴', '')`),
    /check/,
  );
});

test('여정은 본인 것만 보이고 날짜 순서와 통화 형식을 검사합니다', async () => {
  const id = '00000000-0000-0000-0000-0000000000d1';
  await as(A, `insert into public.trips (id, title, stops) values ('${id}', '코스', '{petra}')`);
  assert.equal((await as(A, 'select * from public.trips')).rows.length, 1);
  assert.equal((await as(B, 'select * from public.trips')).rows.length, 0);
  await assert.rejects(
    as(
      B,
      `insert into public.trips (id, title) values ('${id}', '탈취')
       on conflict (id) do update set title = excluded.title`,
    ),
  );
  await assert.rejects(
    as(
      A,
      `insert into public.trips (title, start_date, end_date) values ('x', '2027-05-09', '2027-05-01')`,
    ),
    /check/,
  );
});

test('현장 인증은 본인 것만 보이고 여행지마다 하나이며 방식과 좌표를 검사합니다', async () => {
  const insert = (uid, catalog, extra = "51.1442, -2.6986, 0.4, 'gps'") =>
    as(
      uid,
      `insert into public.checkins (catalog_id, latitude, longitude, distance_km, method)
       values ('${catalog}', ${extra})`,
    );
  await insert(A, 'avalon');
  await insert(B, 'avalon');
  assert.equal((await as(A, 'select * from public.checkins')).rows.length, 1);
  await assert.rejects(insert(A, 'avalon'), /duplicate|unique/);
  await assert.rejects(insert(A, 'camelot', "51, -2, 0.1, 'teleport'"), /check/);
  await assert.rejects(insert(A, 'camelot', "91, -2, 0.1, 'gps'"), /check/);
  await assert.rejects(
    as(
      B,
      `insert into public.checkins (user_id, catalog_id, latitude, longitude, distance_km, method)
       values ('${A}', 'petra', 30.3, 35.4, 0, 'gps')`,
    ),
  );
  assert.equal(
    (await as(B, `delete from public.checkins where user_id = '${A}' returning id`)).rows.length,
    0,
  );
});

test('가입하면 닉네임으로 프로필이 생기고 본인 프로필만 보고 고칠 수 있습니다', async () => {
  const C = '00000000-0000-0000-0000-00000000000c';
  await db.exec(
    `insert into auth.users values ('${C}', 'yushin@users.newworld.app', '{"nickname": "유신", "name": "홍길동"}')`,
  );
  assert.deepEqual((await as(C, 'select nickname, name from public.profiles')).rows[0], {
    nickname: '유신',
    name: '홍길동',
  });
  // 마이그레이션 전에 가입한 회원도 프로필이 있습니다.
  assert.equal((await as(A, 'select nickname from public.profiles')).rows.length, 1);
  assert.equal((await as(A, `select * from public.profiles where id = '${C}'`)).rows.length, 0);
  assert.equal(
    (await as(A, `update public.profiles set nickname = '탈취' where id = '${C}' returning id`))
      .rows.length,
    0,
  );
  await assert.rejects(as(C, `update public.profiles set nickname = 'x'`), /check/);
  await as(C, `update public.profiles set nickname = '유신2', avatar_path = '${C}/a.jpg'`);
  assert.equal((await as(C, 'select nickname from public.profiles')).rows[0].nickname, '유신2');
});

test('닉네임이 없거나 맞지 않으면 이메일 앞부분이나 여행자로 만듭니다', async () => {
  const D = '00000000-0000-0000-0000-00000000000d';
  const E = '00000000-0000-0000-0000-00000000000e';
  await db.exec(`insert into auth.users values ('${D}', 'traveler@users.newworld.app', null)`);
  await db.exec(
    `insert into auth.users values ('${E}', 'x@users.newworld.app', '{"nickname": " "}')`,
  );
  assert.equal((await as(D, 'select nickname from public.profiles')).rows[0].nickname, 'traveler');
  assert.equal((await as(E, 'select nickname from public.profiles')).rows[0].nickname, '여행자');
});

test('복구 코드는 본인만 저장하고, 확인은 서비스 키로만 하며 5번 틀리면 잠깁니다', async () => {
  const F = '00000000-0000-0000-0000-00000000000f';
  const hash = (c) => c.repeat(64);
  await db.exec(`insert into auth.users values ('${F}', 'frank@users.newworld.app', null)`);
  await as(F, `select public.set_recovery_code('${hash('a')}')`);
  // 해시가 든 private 스키마와 확인 함수는 앱(authenticated)에서 쓸 수 없습니다.
  await assert.rejects(as(F, 'select * from private.recovery_codes'));
  await assert.rejects(as(F, `select public.verify_recovery_code('frank', '${hash('a')}')`));
  await assert.rejects(as(F, `select public.set_recovery_code('not-a-hash')`), /check/);

  const verify = async (code) =>
    (await asService(`select public.verify_recovery_code('frank', '${hash(code)}') as id`)).rows[0]
      .id;
  assert.equal(await verify('a'), F);
  for (let i = 0; i < 4; i += 1) assert.equal(await verify('b'), null);
  assert.equal(await verify('a'), F, '4번까지는 맞는 코드로 풀립니다');
  for (let i = 0; i < 5; i += 1) assert.equal(await verify('b'), null);
  await assert.rejects(verify('a'), /Recovery locked/);
  assert.equal(await verify('a').catch(() => 'locked'), 'locked');

  await asService(`update private.recovery_codes set locked_until = null where user_id = '${F}'`);
  await asService(`select public.replace_recovery_code('${F}', '${hash('c')}')`);
  assert.equal(await verify('a'), null, '쓴 코드는 버립니다');
  assert.equal(await verify('c'), F);
  assert.equal(await verify('c').then(() => 'ok'), 'ok');
  assert.equal(
    (await asService(`select public.verify_recovery_code('nobody', '${hash('c')}') as id`)).rows[0]
      .id,
    null,
  );
});

test('복구 코드는 확인하는 순간 새 코드로 바뀌어 같은 코드로 두 번 통과하지 못합니다', async () => {
  const G = '00000000-0000-0000-0000-000000000010';
  const hash = (c) => c.repeat(64);
  await db.exec(`insert into auth.users values ('${G}', 'grace@users.newworld.app', null)`);
  await as(G, `select public.set_recovery_code('${hash('a')}')`);
  await assert.rejects(
    as(G, `select public.claim_recovery_code('grace', '${hash('a')}', '${hash('b')}')`),
  );

  const claim = async (code, next) =>
    (
      await asService(
        `select public.claim_recovery_code('grace', '${hash(code)}', '${hash(next)}') as id`,
      )
    ).rows[0].id;
  // 같은 코드로 온 두 요청: 앞 요청만 통과하고, 뒤 요청은 이미 바뀐 코드와 맞지 않습니다.
  assert.equal(await claim('a', 'b'), G);
  assert.equal(await claim('a', 'c'), null, '쓴 코드는 다시 통하지 않습니다');
  assert.equal(await claim('b', 'd'), G, '새 코드는 뒤 요청이 덮어쓰지 못합니다');
  assert.equal(
    (
      await asService(
        `select public.claim_recovery_code('nobody', '${hash('d')}', '${hash('e')}') as id`,
      )
    ).rows[0].id,
    null,
  );

  for (let i = 0; i < 5; i += 1) assert.equal(await claim('b', 'e'), null);
  await assert.rejects(claim('d', 'e'), /Recovery locked/);
});

test('입력 길이 상한(앱 검증과 같은 값)을 넘는 값은 거부하고, 상한까지는 받습니다', async () => {
  const long = (length) => 'ㄱ'.repeat(length);
  const place = (await insertPlace(A, '길이 검사')).rows[0].id;
  const insertRecord = (columns) =>
    as(
      A,
      `insert into public.records (place_id, ${Object.keys(columns).join(', ')})
       values ($1, ${Object.keys(columns)
         .map((_, index) => `$${index + 2}`)
         .join(', ')})`,
      [place, ...Object.values(columns)],
    );
  await insertRecord({ title: long(100), memo: long(2000), lodging: long(200) });
  await assert.rejects(insertRecord({ memo: long(2001) }), /records_memo_length/);
  await assert.rejects(insertRecord({ title: long(101) }), /records_title_length/);
  await assert.rejects(insertRecord({ transport: long(201) }), /records_short_texts_length/);
  await assert.rejects(insertRecord({ souvenir: long(2001) }), /records_long_texts_length/);
  await assert.rejects(insertRecord({ members: [long(31)] }), /records_members_limit/);
  await assert.rejects(
    insertRecord({ members: Array.from({ length: 51 }, (_, i) => `동행${i}`) }),
    /records_members_limit/,
  );

  await assert.rejects(
    as(A, 'update public.places set memo = $1 where id = $2', [long(2001), place]),
    /places_memo_length/,
  );
  await assert.rejects(
    as(A, 'update public.places set tags = $1 where id = $2', [
      Array.from({ length: 21 }, (_, i) => `t${i}`),
      place,
    ]),
    /places_tags_limit/,
  );
  await as(A, 'update public.places set tags = $1, address = $2 where id = $3', [
    [long(30)],
    long(300),
    place,
  ]);
  await assert.rejects(
    as(A, `insert into public.trips (title, memo) values ('여정', $1)`, [long(2001)]),
    /trips_memo_length/,
  );
  await assert.rejects(
    as(A, `insert into public.trips (title, stops) values ('여정', $1)`, [
      Array.from({ length: 61 }, (_, i) => `d${i}`),
    ]),
    /trips_stops_limit/,
  );
  await assert.rejects(
    as(A, `insert into public.checklist_items (title, category) values ('물', $1)`, [long(31)]),
    /checklist_items_category_length/,
  );
});

// 운영 어드민(20261127000000_admin.sql): 관리자는 private.admins에 있는 계정뿐입니다.
const ADMIN = '00000000-0000-0000-0000-0000000000ad';
await db.exec(`
  insert into auth.users values ('${ADMIN}');
  insert into private.admins (user_id) values ('${ADMIN}');
`);
const destinationRow = (id, extra = '') =>
  `insert into public.catalog_destinations (id, realm, lore, name, tagline, group_name, latitude, longitude${extra ? ', hidden' : ''})
   values ('${id}', 'real', 'history', '유적', '한 줄', '유럽', 51, -1${extra ? `, ${extra}` : ''})`;

test('관리자 여부는 private.admins로만 정해지고 회원이 스스로 관리자가 될 수 없습니다', async () => {
  assert.equal((await as(ADMIN, 'select public.is_admin() as ok')).rows[0].ok, true);
  assert.equal((await as(A, 'select public.is_admin() as ok')).rows[0].ok, false);
  await assert.rejects(
    as(A, `insert into private.admins (user_id) values ($1)`, [A]),
    /permission denied/,
  );
});

test('수록 여행지·코스·뱃지는 관리자만 쓰고, 회원에게는 숨기지 않은 항목만 보입니다', async () => {
  await as(ADMIN, destinationRow('stonehenge'));
  await as(ADMIN, destinationRow('secret-ruin', 'true'));
  await assert.rejects(as(A, destinationRow('member-ruin')), /row-level security/);
  await as(A, `update public.catalog_destinations set name = '탈취' where id = 'stonehenge'`);
  await as(A, `delete from public.catalog_destinations where id = 'stonehenge'`);

  const member = await as(A, 'select id, name from public.catalog_destinations order by id');
  assert.deepEqual(member.rows, [{ id: 'stonehenge', name: '유적' }]);
  const admin = await as(ADMIN, 'select id from public.catalog_destinations order by id');
  assert.deepEqual(
    admin.rows.map((row) => row.id),
    ['secret-ruin', 'stonehenge'],
  );

  await as(
    ADMIN,
    `insert into public.catalog_courses (id, title, summary, stops) values ('arthur', '아더왕의 길', '요약', '{stonehenge,avalon}')`,
  );
  await as(ADMIN, `update public.catalog_courses set hidden = true where id = 'arthur'`);
  assert.equal((await as(A, 'select * from public.catalog_courses')).rows.length, 0);
  await as(
    ADMIN,
    `insert into public.catalog_badges (id, name, description, tone) values ('first-step', '첫 발자국', '설명', 'real')`,
  );
  await assert.rejects(
    as(
      A,
      `insert into public.catalog_badges (id, name, description, tone) values ('x', 'x', 'x', 'real')`,
    ),
    /row-level security/,
  );
});

test('수록 여행지는 세계와 분류가 맞아야 하고 ID 형식과 길이 상한을 지킵니다', async () => {
  await assert.rejects(
    as(
      ADMIN,
      `insert into public.catalog_destinations (id, realm, lore, name, tagline, group_name, latitude, longitude)
       values ('bad-lore', 'real', 'myth', '유적', '한 줄', '유럽', 1, 1)`,
    ),
    /catalog_destinations_lore_check/,
  );
  await assert.rejects(as(ADMIN, destinationRow('Bad ID')), /check/);
  await assert.rejects(
    as(ADMIN, `update public.catalog_destinations set overview = $1 where id = 'stonehenge'`, [
      'ㄱ'.repeat(2001),
    ]),
    /check/,
  );
  await assert.rejects(
    as(
      ADMIN,
      `insert into public.catalog_courses (id, title, summary, stops) values ('one', '하나', '요약', '{stonehenge}')`,
    ),
    /check/,
  );
});

test('관리자 회원 목록은 본명 없이 관리자에게만 보입니다', async () => {
  await as(A, `update public.profiles set name = '홍길동' where id = $1`, [A]);
  const admin = await as(ADMIN, 'select * from public.admin_users order by created_at');
  const total = (await db.query('select count(*)::int as n from public.profiles')).rows[0].n;
  assert.equal(admin.rows.length, total);
  assert.ok(admin.rows.some((row) => row.id === A));
  assert.ok(!('name' in admin.rows[0]));
  assert.equal((await as(A, 'select * from public.admin_users')).rows.length, 0);
  // 회원끼리는 여전히 다른 사람의 프로필을 보지 못합니다.
  assert.equal((await as(B, 'select * from public.profiles where id = $1', [A])).rows.length, 0);
});

test('관리자는 모든 스탬프를 보고 취소할 수 있고, 회원은 남의 스탬프를 지우지 못합니다', async () => {
  const insert = (uid, catalogId) =>
    as(
      uid,
      `insert into public.checkins (catalog_id, latitude, longitude, distance_km, method)
       values ($1, 51, -1, 0.2, 'gps') returning id`,
      [catalogId],
    );
  const stamp = (await insert(B, 'admin-test-stonehenge')).rows[0].id;
  await as(A, 'delete from public.checkins where id = $1', [stamp]);
  assert.equal(
    (await as(B, 'select * from public.checkins where id = $1', [stamp])).rows.length,
    1,
  );
  const all = await as(ADMIN, 'select user_id from public.checkins where id = $1', [stamp]);
  assert.equal(all.rows[0].user_id, B);
  await as(ADMIN, 'delete from public.checkins where id = $1', [stamp]);
  assert.equal(
    (await as(B, 'select * from public.checkins where id = $1', [stamp])).rows.length,
    0,
  );
});

test('회원은 남을 신고하고 자기 신고만 보며, 처리는 관리자 함수로만 합니다', async () => {
  const report = (uid, target, kind, reason) =>
    as(
      uid,
      `insert into public.profile_reports (target_id, target, reason) values ($1, $2, $3) returning id`,
      [target, kind, reason],
    );
  const first = (await report(A, B, 'nickname', '광고 닉네임')).rows[0].id;
  const second = (await report(ADMIN, B, 'nickname', '같은 신고')).rows[0].id;
  await assert.rejects(report(A, A, 'nickname', '나를 신고'), /profile_reports_not_self/);
  await assert.rejects(
    as(
      A,
      `insert into public.profile_reports (target_id, target, reason, status) values ($1, 'avatar', '처리된 척', 'resolved')`,
      [B],
    ),
    /row-level security/,
  );
  assert.equal((await as(B, 'select * from public.profile_reports')).rows.length, 0);
  assert.equal((await as(A, 'select * from public.profile_reports')).rows.length, 1);

  // 회원이 직접 상태를 바꾸거나 처리 함수를 부를 수 없습니다.
  await as(A, `update public.profile_reports set status = 'dismissed' where id = $1`, [first]);
  await assert.rejects(
    as(A, `select public.admin_handle_report($1, 'dismiss', '메모')`, [first]),
    /관리자 권한이 없습니다/,
  );
  await assert.rejects(
    as(ADMIN, `select public.admin_handle_report($1, 'remove_avatar', '메모')`, [first]),
    /맞지 않습니다/,
  );
  await assert.rejects(
    as(ADMIN, `select public.admin_handle_report($1, 'reset_nickname', '')`, [first]),
    /처리 메모/,
  );

  await as(ADMIN, `select public.admin_handle_report($1, 'reset_nickname', '광고')`, [first]);
  const nickname = (await as(B, 'select nickname from public.profiles where id = $1', [B])).rows[0]
    .nickname;
  assert.match(nickname, /^여행자[0-9a-f]{4}$/);
  const handled = await as(
    ADMIN,
    'select id, status, handled_by from public.profile_reports where id = any($1) order by created_at',
    [[first, second]],
  );
  assert.deepEqual(
    handled.rows.map((row) => [row.status, row.handled_by]),
    [
      ['resolved', ADMIN],
      ['resolved', ADMIN],
    ],
  );
  await assert.rejects(
    as(ADMIN, `select public.admin_handle_report($1, 'dismiss', '다시')`, [first]),
    /이미 처리한 신고/,
  );
});
