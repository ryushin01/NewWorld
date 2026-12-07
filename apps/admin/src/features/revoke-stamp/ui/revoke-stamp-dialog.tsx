import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBackend, type Stamp } from '@admin/shared/api';
import { stampKeys } from '@admin/entities/stamp';
import { Button, Dialog, ErrorState, useAnnounce } from '@admin/shared/ui';

/** 부정 인증으로 보이는 스탬프를 취소합니다. 되돌릴 수 없어 한 번 더 확인합니다. */
export function RevokeStampDialog({
  stamp,
  label,
  onClose,
}: {
  stamp: Stamp | null;
  label: string;
  onClose: () => void;
}) {
  const backend = useBackend();
  const client = useQueryClient();
  const announce = useAnnounce();
  const revoke = useMutation({
    // 스탬프 id로 취소를 요청합니다.
    mutationFn: (id: string) => backend.revokeStamp(id),
    // 스탬프 목록 캐시를 낡은 것으로 표시해, 취소한 것이 빠진 목록을 다시 받습니다.
    onSuccess: () => client.invalidateQueries({ queryKey: stampKeys.all }),
  });
  return (
    <Dialog open={Boolean(stamp)} title="스탬프 취소" onClose={onClose}>
      <p className="dialog__text">
        {label} 스탬프를 취소할까요? 회원의 기념 뱃지 진행도에서도 빠지고 되돌릴 수 없습니다.
      </p>
      {/* 취소가 실패하면 오류를 보여 줍니다. */}
      {revoke.error ? <ErrorState error={revoke.error} /> : null}
      <div className="form__actions">
        {/* 취소하지 않고 대화상자만 닫습니다. */}
        <Button variant="line" onClick={onClose}>
          그대로 두기
        </Button>
        <Button
          // 되돌릴 수 없는 동작이라 위험 색으로 구분합니다.
          variant="danger"
          // 요청 중에는 다시 누를 수 없습니다.
          disabled={revoke.isPending}
          // mutate의 두 번째 인자로 이 버튼에서만 할 일(알림·닫기)을 넘깁니다.
          onClick={() =>
            stamp &&
            revoke.mutate(stamp.id, {
              onSuccess: () => {
                announce(`${label} 스탬프를 취소했습니다.`);
                onClose();
              },
            })
          }
        >
          스탬프 취소
        </Button>
      </div>
    </Dialog>
  );
}
