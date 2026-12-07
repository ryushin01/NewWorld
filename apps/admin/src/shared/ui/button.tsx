import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from '../lib/router';
import { Arrow } from './arrow';

type Variant = 'bracket' | 'solid' | 'line' | 'danger';

const className = (variant: Variant, extra?: string) =>
  ['button', `button--${variant}`, extra].filter(Boolean).join(' ');

/** '[ 저장 → ]' 모양. 대괄호와 화살표는 장식이라 낭독하지 않습니다. */
function Inner({ variant, children }: { variant: Variant; children: ReactNode }) {
  if (variant !== 'bracket') return <span className="button__label">{children}</span>;
  return (
    <>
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
    <Link to={to} className={className(variant)}>
      <Inner variant={variant}>{children}</Inner>
    </Link>
  );
}
