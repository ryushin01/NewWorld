// 계정 삭제 Edge Function. 기록 사진과 프로필 사진 파일을 지운 뒤 회원을 삭제합니다.
// DB의 데이터(장소·기록·여정 등)는 외래 키의 on delete cascade로 회원과 함께 지워집니다.
// 회원 삭제는 관리자 권한(서비스 키)이 필요해 앱이 아니라 서버에서 합니다. 서비스 키는 서버 환경 변수에만 있습니다.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { chunk, fetchAllPages, PAGE_SIZE } from './pages.ts';

const REMOVE_BATCH = 100;

// Deno.serve: 요청마다 이 함수가 불리고, 돌려준 Response가 응답이 됩니다.
Deno.serve(async (request) => {
  // 앱이 보낸 로그인 토큰(Authorization: Bearer …)으로 누가 요청했는지 확인합니다.
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ error: '인증이 필요합니다.' }, { status: 401 });

  // 서비스 키 클라이언트는 RLS를 거치지 않으므로, 아래 조회에는 꼭 user_id 조건을 붙입니다.
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const token = authorization.replace(/^Bearer /, '');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: '인증이 필요합니다.' }, { status: 401 });

  const userId = data.user.id;
  try {
    // 한 번에 1,000행까지만 오므로 끝까지 나눠 읽어, 사진이 많은 회원도 파일이 남지 않게 합니다.
    const photos = await fetchAllPages<{ storage_path: string }>(
      (after) => {
        const query = admin
          .from('record_photos')
          .select('storage_path')
          .eq('user_id', userId)
          .order('storage_path')
          .limit(PAGE_SIZE);
        return after ? query.gt('storage_path', after) : query;
      },
      (row) => row.storage_path,
    );
    for (const paths of chunk(
      photos.map((photo) => photo.storage_path),
      REMOVE_BATCH,
    )) {
      const { error: removeError } = await admin.storage.from('record-photos').remove(paths);
      if (removeError) throw removeError;
    }

    // 프로필 사진은 "회원 id/파일" 폴더에 있어 폴더 목록으로 찾습니다.
    const { data: avatars, error: avatarError } = await admin.storage
      .from('avatars')
      .list(userId, { limit: 1000 });
    if (avatarError) throw avatarError;
    if (avatars && avatars.length > 0) {
      const { error: removeError } = await admin.storage
        .from('avatars')
        .remove(avatars.map((file) => `${userId}/${file.name}`));
      if (removeError) throw removeError;
    }
    // 파일을 다 지우지 못했으면 계정을 남겨 두어 다시 시도할 수 있게 합니다.
  } catch (cleanupError) {
    const message = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
    return Response.json({ error: message }, { status: 500 });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) return Response.json({ error: deleteError.message }, { status: 500 });
  return Response.json({ ok: true });
});
