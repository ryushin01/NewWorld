import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { AdminError, LIMITS, useBackend, type Course, type CourseInput } from '@admin/shared/api';
import { courseKeys } from '@admin/entities/course';
import { useDestinations } from '@admin/entities/destination';
import { navigate } from '@admin/shared/lib';
import { Button, ButtonLink, ErrorState, Field, useAnnounce } from '@admin/shared/ui';
import { courseFormSchema, type CourseFormValues } from '../model/schema';
import { StopsEditor } from './stops-editor';

/** 전설의 현장 코스 추가·수정. initial이 있으면 수정입니다. 코스를 만들면 앱이 '○○ 완주' 뱃지를 함께 계산합니다. */
export function CourseForm({ initial }: { initial?: Course }) {
  const backend = useBackend();
  const client = useQueryClient();
  const announce = useAnnounce();
  // 여행지 고르기 목록을 채울 전체 여행지입니다.
  const destinations = useDestinations();
  const save = useMutation({
    // 수정이면 update, 추가이면 create 모드로 저장합니다.
    mutationFn: (input: CourseInput) => backend.saveCourse(input, initial ? 'update' : 'create'),
    // 코스 목록 캐시를 낡은 것으로 표시해 저장한 내용으로 다시 받습니다.
    onSuccess: () => client.invalidateQueries({ queryKey: courseKeys.all }),
  });
  const {
    // register: 일반 입력칸 연결, control: Controller 연결, setError: 서버 오류를 칸에 붙이기
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CourseFormValues>({
    resolver: zodResolver(courseFormSchema),
    // 수정이면 기존 코스 값으로, 추가이면 빈 값으로 시작합니다.
    defaultValues: initial ?? { id: '', title: '', summary: '', stops: [] },
  });

  // 검사를 통과한 값만 저장합니다.
  const submit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(values);
      announce(`${saved.title} 코스를 저장했습니다.`);
      // 저장한 뒤 코스 목록으로 돌아갑니다.
      navigate('/courses');
      // 같은 ID가 이미 있으면 ID 칸에 오류를 붙이고 그 칸으로 초점을 옮깁니다. 다른 오류는 아래 ErrorState가 보여 줍니다.
    } catch (error) {
      if (error instanceof AdminError && error.code === 'conflict') {
        setError('id', { message: error.message }, { shouldFocus: true });
      }
    }
  });

  return (
    <form
      className="form"
      noValidate
      onSubmit={submit}
      // 폼 영역에 이름을 붙여 낭독기가 어떤 폼인지 알립니다.
      aria-label={initial ? '코스 수정' : '코스 추가'}
    >
      {/* fieldset·legend로 입력칸을 묶어 낭독기가 묶음 제목을 함께 읽게 합니다. */}
      <fieldset className="form__section">
        {/* 영문 머리글은 장식이라 읽지 않습니다. */}
        <legend className="form__legend">
          <span aria-hidden="true">COURSE</span> 코스
        </legend>
        <div className="form__grid">
          <Field
            label="ID"
            required
            error={errors.id?.message}
            hint={initial ? '뱃지 ID(course-…)와 이어져 바꿀 수 없습니다.' : '예: silk-road'}
          >
            {(props) => (
              // 수정할 때는 ID를 읽기 전용으로 둡니다.
              <input className="input" readOnly={Boolean(initial)} {...props} {...register('id')} />
            )}
          </Field>
          <Field label="코스 이름" required error={errors.title?.message}>
            {(props) => (
              <input
                className="input"
                maxLength={LIMITS.courseTitle}
                {...props}
                {...register('title')}
              />
            )}
          </Field>
        </div>
        <Field label="코스 소개" required error={errors.summary?.message}>
          {(props) => (
            <textarea className="input input--area" rows={3} {...props} {...register('summary')} />
          )}
        </Field>
      </fieldset>
      {/* fieldset·legend로 입력칸을 묶어 낭독기가 묶음 제목을 함께 읽게 합니다. */}
      <fieldset className="form__section">
        <legend className="form__legend">
          <span aria-hidden="true">STOPS</span> 들르는 여행지
        </legend>
        <Field
          label="여행지 더하기"
          // 배열 전체에 걸린 오류(개수·중복)도 함께 보여 줍니다.
          error={errors.stops?.message ?? errors.stops?.root?.message}
          hint={`2~${LIMITS.courseStops}곳, 순서대로 들릅니다.`}
        >
          {(props) => (
            // StopsEditor는 일반 입력칸이 아니라 배열을 다루므로 Controller로 폼 값과 잇습니다.
            <Controller
              control={control}
              name="stops"
              render={({ field }) => (
                <StopsEditor
                  inputId={props.id}
                  selectRef={field.ref}
                  describedBy={props['aria-describedby']}
                  error={errors.stops?.message}
                  value={field.value}
                  onChange={field.onChange}
                  destinations={destinations.data ?? []}
                />
              )}
            />
          )}
        </Field>
      </fieldset>
      {/* 같은 ID 충돌은 ID 칸 오류로 이미 보여 주므로, 그 밖의 저장 오류만 보여 줍니다. */}
      {save.error && !(save.error instanceof AdminError && save.error.code === 'conflict') ? (
        <ErrorState error={save.error} />
      ) : null}
      <div className="form__actions">
        {/* 저장하지 않고 목록으로 돌아갑니다. */}
        <ButtonLink to="/courses" variant="line">
          취소
        </ButtonLink>
        {/* 저장 요청 중에는 글자를 바꾸고 disabled로 중복 제출을 막습니다. */}
        <Button type="submit" variant="solid" disabled={save.isPending}>
          {save.isPending ? '저장하는 중' : initial ? '수정 저장' : '코스 추가'}
        </Button>
      </div>
    </form>
  );
}
