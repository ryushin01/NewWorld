import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useBackend } from '@admin/shared/api';
import { sessionKey } from '@admin/entities/session';
import { Button, Dialog, useAnnounce } from '@admin/shared/ui';

/** 데모 데이터를 처음 상태로 되돌립니다. 백엔드에 resetDemo가 있을 때(데모 모드)만 보입니다. */
export function DemoReset() {
  const backend = useBackend();
  const client = useQueryClient();
  const announce = useAnnounce();
  // 확인 대화상자가 열려 있는지
  const [open, setOpen] = useState(false);
  // 실제 서버(Supabase)에는 초기화 기능이 없으므로 버튼도 그리지 않습니다.
  if (!backend.resetDemo) return null;
  // 위에서 있음을 확인한 함수를 변수에 담아 아래에서 바로 부릅니다.
  const reset = backend.resetDemo;
  return (
    <>
      {/* 누르면 바로 지우지 않고 확인 대화상자부터 엽니다. */}
      <Button variant="line" onClick={() => setOpen(true)}>
        데모 데이터 초기화
      </Button>
      <Dialog open={open} title="데모 데이터 초기화" onClose={() => setOpen(false)}>
        <p className="dialog__text">
          이 브라우저에 저장된 데모 데이터(추가·수정한 여행지, 처리한 신고 등)를 지우고 처음 시드로
          되돌립니다.
        </p>
        <div className="form__actions">
          {/* 지우지 않고 대화상자만 닫습니다. */}
          <Button variant="line" onClick={() => setOpen(false)}>
            그대로 두기
          </Button>
          <Button
            // 되돌릴 수 없는 동작이라 위험 색으로 구분합니다.
            variant="danger"
            onClick={async () => {
              // 브라우저 저장소의 데모 데이터를 시드로 되돌립니다.
              await reset();
              // 로그인 상태(세션)는 두고 나머지 목록만 다시 받습니다.
              await client.invalidateQueries({
                predicate: (query) => query.queryKey[0] !== sessionKey[0],
              });
              // 화면 전환 없이 결과를 낭독기에 알립니다.
              announce('데모 데이터를 처음 상태로 되돌렸습니다.');
              setOpen(false);
            }}
          >
            초기화
          </Button>
        </div>
      </Dialog>
    </>
  );
}
