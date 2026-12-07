import { useId, type ReactElement, type ReactNode } from 'react';

type ControlProps = {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby'?: string;
};

/**
 * 레이블·도움말·오류를 입력칸에 잇습니다. 오류는 aria-invalid와 aria-describedby로 연결하고,
 * 초점 이동은 폼(React Hook Form의 shouldFocusError)이 맡습니다.
 * children은 함수(render prop)라, 입력칸에 넣을 id·aria 속성을 받아 직접 붙입니다.
 */
export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  children: (props: ControlProps) => ReactElement;
}) {
  const id = useId();
  // useId가 만든 id에 접미사를 붙여 레이블·도움말·오류가 서로 다른 id를 갖게 합니다.
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  // 오류를 먼저 읽고 도움말을 읽습니다. 둘 다 없으면 속성을 빼려고 undefined로 둡니다.
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      {/* htmlFor로 입력칸과 이어, 레이블을 눌러도 입력칸에 초점이 갑니다. */}
      <label className="field__label" htmlFor={id}>
        {label}
        {/* 필수 표시는 색이 아니라 글자로 알립니다. */}
        {required ? (
          <>
            {' '}
            <span className="field__required">(필수)</span>
          </>
        ) : null}
      </label>
      {/* 입력칸 요소는 호출하는 쪽이 그립니다. 여기서는 id와 접근성 속성만 건네줍니다. */}
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {/* 도움말이 있을 때만 그리며, 입력칸이 aria-describedby로 가리킵니다. */}
      {hint ? (
        <p className="field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {/* 오류가 있을 때만 그리며, 입력칸이 aria-describedby로 가리킵니다. */}
      {error ? (
        <p className="field__error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
