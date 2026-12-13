import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import {
  AdminError,
  LIMITS,
  LORE_LABELS,
  LORES_BY_REALM,
  REALM_LABELS,
  realmSchema,
  type Destination,
} from '@admin/shared/api';
import { navigate, withParticle } from '@admin/shared/lib';
import { Button, ButtonLink, ErrorState, Field, useAnnounce } from '@admin/shared/ui';
import { destinationFormSchema, type DestinationFormValues } from '../model/schema';
import { useSaveDestination } from '../model/use-save-destination';

/** 새 여행지 폼의 처음 값 */
const EMPTY: DestinationFormValues = {
  id: '',
  realm: 'real',
  lore: 'history',
  name: '',
  originalName: '',
  tagline: '',
  group: '',
  location: '',
  era: '',
  latitude: 0,
  longitude: 0,
  overview: '',
};

/** 여행지 추가·수정 폼. 제출할 때 오류가 있으면 React Hook Form이 첫 오류 칸으로 초점을 옮깁니다. */
export function DestinationForm({ initial }: { initial?: Destination }) {
  // initial이 있으면 수정, 없으면 추가입니다.
  const mode = initial ? 'update' : 'create';
  const save = useSaveDestination(mode);
  const announce = useAnnounce();
  const {
    // register: 일반 입력칸 연결, control·useWatch: 값 지켜보기, setValue: 값 직접 바꾸기, setError: 서버 오류를 칸에 붙이기
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<DestinationFormValues>({
    resolver: zodResolver(destinationFormSchema),
    // 수정이면 기존 여행지 값으로, 추가이면 빈 값으로 시작합니다.
    defaultValues: initial ?? EMPTY,
  });
  // 세계 값을 지켜보다가 바뀌면 분류 선택지를 그 세계에 맞게 다시 그립니다.
  const realm = useWatch({ control, name: 'realm' });

  const submit = handleSubmit(async (values) => {
    try {
      // 저장 요청이 끝날 때까지 기다리고, 실패하면 아래 catch로 갑니다.
      const saved = await save.mutateAsync(values);
      announce(`${withParticle(saved.name, '을/를')} 저장했습니다.`);
      // 저장하면 그 여행지 상세로 갑니다. id에 특수문자가 있어도 주소가 깨지지 않게 인코딩합니다.
      navigate(`/destinations/${encodeURIComponent(saved.id)}`);
    } catch (error) {
      // 같은 ID가 이미 있으면 ID 칸에 오류를 붙이고 그 칸으로 초점을 옮깁니다.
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
      aria-label={initial ? '여행지 수정' : '여행지 추가'}
    >
      <fieldset className="form__section">
        {/* 영문 머리글은 장식이라 읽지 않고 한국어 제목만 읽습니다. */}
        <legend className="form__legend">
          <span aria-hidden="true">BASIC</span> 기본 정보
        </legend>
        <div className="form__grid">
          <Field
            label="ID"
            required
            error={errors.id?.message}
            // ID는 앱의 스탬프·코스가 가리키므로 만든 뒤에는 읽기 전용입니다.
            hint={
              initial
                ? '앱의 스탬프·코스가 이 ID를 가리켜 바꿀 수 없습니다.'
                : '예: stonehenge. 저장한 뒤에는 바꿀 수 없습니다.'
            }
          >
            {(props) => (
              // 수정할 때는 ID를 읽기 전용으로 둡니다.
              <input className="input" readOnly={Boolean(initial)} {...props} {...register('id')} />
            )}
          </Field>
          <Field label="이름" required error={errors.name?.message}>
            {(props) => (
              <input
                className="input"
                maxLength={LIMITS.destinationName}
                {...props}
                {...register('name')}
              />
            )}
          </Field>
          <Field label="원어 이름" error={errors.originalName?.message}>
            {(props) => (
              // lang="en": 스크린 리더가 영어 발음으로 읽습니다.
              <input className="input" lang="en" {...props} {...register('originalName')} />
            )}
          </Field>
          <Field label="한 줄 소개" required error={errors.tagline?.message}>
            {(props) => (
              <input
                className="input"
                maxLength={LIMITS.tagline}
                {...props}
                {...register('tagline')}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className="form__section">
        {/* 영문 머리글은 장식이라 읽지 않고 한국어 제목만 읽습니다. */}
        <legend className="form__legend">
          <span aria-hidden="true">CATEGORY</span> 분류
        </legend>
        <div className="form__grid">
          <Field label="세계" required error={errors.realm?.message}>
            {(props) => (
              <select
                className="input"
                {...props}
                // 세계를 바꾸면 분류를 그 세계의 첫 분류로 맞춰, 짝이 맞지 않는 값이 남지 않게 합니다.
                {...register('realm', {
                  onChange: (event: { target: { value: string } }) => {
                    const next = realmSchema.safeParse(event.target.value);
                    if (next.success) setValue('lore', LORES_BY_REALM[next.data][0] ?? 'history');
                  },
                })}
              >
                {/* Zod enum의 options로 세계 선택지를 만듭니다. */}
                {realmSchema.options.map((value) => (
                  <option key={value} value={value}>
                    {REALM_LABELS[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="분류" required error={errors.lore?.message}>
            {(props) => (
              <select className="input" {...props} {...register('lore')}>
                {/* 고른 세계에 속한 분류만 보여 줍니다. */}
                {LORES_BY_REALM[realm].map((value) => (
                  <option key={value} value={value}>
                    {LORE_LABELS[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="묶음"
            required
            error={errors.group?.message}
            hint="실존은 대륙(예: 유럽), 환상은 전승권(예: 켈트·아더왕)"
          >
            {(props) => <input className="input" {...props} {...register('group')} />}
          </Field>
          <Field label="시대" error={errors.era?.message}>
            {(props) => <input className="input" {...props} {...register('era')} />}
          </Field>
        </div>
      </fieldset>

      <fieldset className="form__section">
        <legend className="form__legend">
          <span aria-hidden="true">LOCATION</span> 위치
        </legend>
        <div className="form__grid">
          <Field label="지역" error={errors.location?.message}>
            {(props) => <input className="input" {...props} {...register('location')} />}
          </Field>
          <Field label="위도" required error={errors.latitude?.message} hint="-90~90">
            {(props) => (
              <input
                className="input"
                // step="any": 소수점 좌표도 허용합니다. inputMode="decimal": 모바일에서 숫자 키패드를 띄웁니다.
                type="number"
                step="any"
                inputMode="decimal"
                {...props}
                // valueAsNumber: 입력 글자를 숫자로 바꿔 폼 값에 넣습니다(빈칸은 NaN).
                {...register('latitude', { valueAsNumber: true })}
              />
            )}
          </Field>
          <Field label="경도" required error={errors.longitude?.message} hint="-180~180">
            {(props) => (
              <input
                className="input"
                // step="any": 소수점 좌표도 허용합니다. inputMode="decimal": 모바일에서 숫자 키패드를 띄웁니다.
                type="number"
                step="any"
                inputMode="decimal"
                {...props}
                {...register('longitude', { valueAsNumber: true })}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className="form__section">
        <legend className="form__legend">
          <span aria-hidden="true">STORY</span> 소개
        </legend>
        <Field label="소개" error={errors.overview?.message} hint={`${LIMITS.overview}자 이하`}>
          {(props) => (
            <textarea className="input input--area" rows={6} {...props} {...register('overview')} />
          )}
        </Field>
      </fieldset>

      {/* 같은 ID 충돌은 ID 칸 오류로 이미 보여 주므로, 그 밖의 저장 오류만 보여 줍니다. */}
      {save.error && !(save.error instanceof AdminError && save.error.code === 'conflict') ? (
        <ErrorState error={save.error} />
      ) : null}
      <div className="form__actions">
        <ButtonLink
          // 수정 중이면 그 여행지 상세로, 추가 중이면 목록으로 돌아갑니다.
          to={initial ? `/destinations/${encodeURIComponent(initial.id)}` : '/destinations'}
          variant="line"
        >
          취소
        </ButtonLink>
        {/* 저장 요청 중에는 글자를 바꾸고 disabled로 중복 제출을 막습니다. */}
        <Button type="submit" variant="solid" disabled={save.isPending}>
          {save.isPending ? '저장하는 중' : initial ? '수정 저장' : '여행지 추가'}
        </Button>
      </div>
    </form>
  );
}
