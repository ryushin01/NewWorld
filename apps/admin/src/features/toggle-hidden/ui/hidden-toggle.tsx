import { withParticle } from '@admin/shared/lib';
import { Button, useAnnounce } from '@admin/shared/ui';
import { useToggleHidden, type HideableKind } from '../model/use-toggle-hidden';

/** 숨기기·다시 보이기 버튼. 이름을 함께 읽어 목록에서도 어떤 항목인지 알 수 있습니다. */
export function HiddenToggle({
  kind,
  id,
  name,
  hidden,
}: {
  kind: HideableKind;
  id: string;
  name: string;
  hidden: boolean;
}) {
  const toggle = useToggleHidden(kind);
  const announce = useAnnounce();
  return (
    <Button
      variant="line"
      className="row__action"
      // 버튼 글자는 '숨기기'뿐이라, 보조 기술이 읽을 이름에 대상 항목을 붙입니다.
      aria-label={`${name} ${hidden ? '다시 보이기' : '숨기기'}`}
      // 요청 중에는 다시 누를 수 없습니다.
      disabled={toggle.isPending}
      onClick={() =>
        toggle.mutate(
          // 지금 상태의 반대로 바꿉니다.
          { id, hidden: !hidden },
          {
            // 바뀐 결과를 낭독기에 알립니다.
            onSuccess: () =>
              announce(
                `${withParticle(name, '을/를')} ${hidden ? '다시 보이게 했습니다' : '숨겼습니다'}.`,
              ),
            // 실패도 화면 전환 없이 알립니다.
            onError: (error) => announce(error.message),
          },
        )
      }
    >
      {/* 지금 상태의 반대 동작을 글자로 보여 줍니다. */}
      {hidden ? '다시 보이기' : '숨기기'}
    </Button>
  );
}
