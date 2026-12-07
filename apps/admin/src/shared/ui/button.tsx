import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from '../lib/router';
import { Arrow } from './arrow';

// bracket: [ 저장 → ] 기본형, solid: 채운 버튼, line: 테두리 버튼, danger: 삭제 등 위험한 동작
type Variant = 'bracket' | 'solid' | 'line' | 'danger';

// 값이 없는(undefined) extra는 filter(Boolean)으로 빼고 공백으로 이어 붙입니다.
const className = (variant: Variant, extra?: string) =>
  ['button', `button--${variant}`, extra].filter(Boolean).join(' ');

/** '[ 저장 → ]' 모양. 대괄호와 화살표는 장식이라 낭독하지 않습니다. */
function Inner({ variant, children }: { variant: Variant; children: ReactNode }) {
  // 대괄호·화살표 장식은 기본형(bracket)에만 붙입니다.
  if (variant !== 'bracket') return <span className="button__label">{children}</span>;
  return (
    <>
      {/* 장식 대괄호라 스크린 리더는 건너뜁니다. 읽히는 것은 label뿐입니다. */}
      <span className="button__bracket" aria-hidden="true">
        [
      </span>
      <span className="button__label">{children}</span>
      <Arrow />
      <span className="button__bracket" aria-hidden="true">
        ]
      </span>
    </>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

/** type="button"을 기본으로 둬, 폼 안에서 실수로 제출되지 않게 합니다(제출 버튼은 type="submit"을 넘김). */
export function Button({ variant = 'bracket', className: extra, children, ...rest }: ButtonProps) {
  return (
    // ...rest로 disabled·onClick·type="submit" 같은 일반 버튼 속성을 그대로 넘깁니다(type은 뒤의 값이 앞의 기본값을 덮어씀).
    <button type="button" className={className(variant, extra)} {...rest}>
      <Inner variant={variant}>{children}</Inner>
    </button>
  );
}

/** 버튼처럼 보이는 링크. 화면 이동은 버튼이 아니라 링크로 해야 새 탭 열기 등이 됩니다. */
export function ButtonLink({
  to,
  variant = 'bracket',
  children,
}: {
  to: string;
  variant?: Variant;
  children: ReactNode;
}) {
  return (
    // 실제 <a> 링크라 키보드(Enter)와 새 탭 열기가 됩니다.
    <Link to={to} className={className(variant)}>
      <Inner variant={variant}>{children}</Inner>
    </Link>
  );
}
