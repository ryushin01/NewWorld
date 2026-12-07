import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { LIMITS, useBackend, type Badge, type BadgeInput } from '@admin/shared/api';
import { badgeKeys } from '@admin/entities/badge';
import { Button, Dialog, ErrorState, Field, useAnnounce } from '@admin/shared/ui';

// 폼 입력 검사 규칙입니다. 오류 문구는 입력칸 아래에 그대로 보입니다.
const badgeFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, '뱃지 이름을 입력해 주세요.')
    // 길이 상한은 앱·DB 제약과 같은 LIMITS를 씁니다.
    .max(LIMITS.badgeName, `뱃지 이름은 ${LIMITS.badgeName}자 이하입니다.`),
  description: z
    .string()
    .trim()
    .min(1, '설명을 입력해 주세요.')
    .max(LIMITS.badgeDescription, `설명은 ${LIMITS.badgeDescription}자 이하입니다.`),
});

/** 대화상자 안의 폼. 대화상자가 열릴 때마다 새로 그려져 기본값이 그 뱃지로 채워집니다. */
function BadgeForm({ badge, onDone }: { badge: Badge; onDone: () => void }) {
  const backend = useBackend();
  const client = useQueryClient();
  const announce = useAnnounce();
  const save = useMutation({
    // 뱃지 id와 고친 값을 백엔드로 보내 저장합니다.
    mutationFn: (input: BadgeInput) => backend.saveBadge(badge.id, input),
    // 뱃지 목록 캐시를 낡은 것으로 표시해, 목록이 고친 이름·설명으로 다시 받아집니다.
    onSuccess: () => client.invalidateQueries({ queryKey: badgeKeys.all }),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
    // zodResolver: 제출할 때 Zod 스키마로 검사하고, 오류 문구를 errors에 칸별로 넣습니다.
  } = useForm<BadgeInput>({
    resolver: zodResolver(badgeFormSchema),
    defaultValues: { name: badge.name, description: badge.description },
  });
  return (
    // noValidate: 브라우저 기본 검사 말풍선 대신 우리 오류 문구를 씁니다.
    <form
      className="form"
      noValidate
      // handleSubmit: 검사를 통과하면 저장하고, 끝나면 낭독 알림과 함께 창을 닫습니다.
      onSubmit={handleSubmit(async (values) => {
        await save.mutateAsync(values);
        // 화면 전환이 없으므로 저장 결과를 낭독 알림으로 알립니다.
        announce(`${values.name} 뱃지를 저장했습니다.`);
        onDone();
      })}
    >
      {/* Field는 id·aria 속성(props)을 함수로 넘기고, register가 주는 name·ref·onChange와 함께 입력칸에 펼칩니다. */}
      <Field label="뱃지 이름" required error={errors.name?.message}>
        {(props) => <input className="input" {...props} {...register('name')} />}
      </Field>
      <Field
        label="설명"
        required
        error={errors.description?.message}
        // 획득 조건은 앱 코드가 계산하므로 고칠 수 없다는 것을 함께 보여 줍니다.
        hint={`획득 조건: ${badge.rule} (조건은 앱 코드에서 계산합니다)`}
      >
        {(props) => (
          <textarea
            className="input input--area"
            rows={3}
            {...props}
            {...register('description')}
          />
        )}
      </Field>
      {/* 저장이 실패하면 오류를 폼 안에 보여 줍니다. */}
      {save.error ? <ErrorState error={save.error} /> : null}
      <div className="form__actions">
        {/* 저장 요청 중에는 disabled로 다시 제출하지 못하게 합니다. */}
        <Button type="submit" variant="solid" disabled={save.isPending}>
          뱃지 저장
        </Button>
      </div>
    </form>
  );
}

/** 기념 뱃지의 이름·설명을 고치는 모달. badge가 null이면 닫혀 있습니다. */
export function BadgeEditDialog({ badge, onClose }: { badge: Badge | null; onClose: () => void }) {
  return (
    <Dialog
      // badge가 있으면 열고, null이면 닫습니다.
      open={Boolean(badge)}
      title={badge ? `${badge.name} 뱃지 고치기` : '뱃지 고치기'}
      onClose={onClose}
    >
      {badge ? <BadgeForm badge={badge} onDone={onClose} /> : null}
    </Dialog>
  );
}
