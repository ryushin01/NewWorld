import type { AdminUser } from '@admin/shared/api';

/** 프로필 사진. 없으면 닉네임 첫 글자를 둡니다. 옆에 닉네임이 있어 alt는 비워 장식으로 둡니다. */
export function Avatar({
  user,
  size = 48,
}: {
  user: Pick<AdminUser, 'nickname' | 'avatarUrl'>;
  size?: number;
}) {
  // 사진이 있으면 이미지를, 없으면 닉네임 첫 글자를 넣은 원을 그립니다.
  return user.avatarUrl ? (
    <img className="avatar" src={user.avatarUrl} alt="" width={size} height={size} />
  ) : (
    // 사진이 없을 때도 같은 크기가 되도록 style로 지정합니다.
    <span className="avatar avatar--empty" style={{ width: size, height: size }} aria-hidden="true">
      {user.nickname.slice(0, 1)}
    </span>
  );
}
