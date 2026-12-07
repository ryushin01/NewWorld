import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

/** Tab으로 갈 수 있는 요소를 찾는 선택자 */
const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/**
 * 네이티브 <dialog>를 모달로 엽니다. showModal()이 바깥을 비활성(inert)으로 만들고
 * Escape로 닫히며, 닫히면 연 버튼(트리거)으로 초점을 돌려줍니다.
 */
export function Dialog({
  open,
  title,
  onClose,
  children,
  className,
  shouldRestoreFocus,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  // 링크로 다른 화면에 갈 때처럼 초점을 돌려주지 않아야 하면 false를 돌려줍니다.
  shouldRestoreFocus?: () => boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<Element | null>(null);
  // useId: 제목과 대화상자를 aria-labelledby로 잇는 고유 id를 만듭니다.
  const titleId = useId();

  // open 값에 맞춰 열고 닫습니다. 열 때 지금 초점이 있는 요소를 기억해 둡니다.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      trigger.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Escape·닫기 버튼·코드로 닫혀도 모두 close 이벤트로 이곳에 옵니다.
  const handleClose = () => {
    onClose();
    const target = trigger.current;
    if (shouldRestoreFocus && !shouldRestoreFocus()) return;
    if (target instanceof HTMLElement && target.isConnected) target.focus();
  };

  // Tab이 마지막 칸에서 처음 칸으로, Shift+Tab이 처음에서 마지막으로 돌게 합니다.
  // 브라우저는 모달 밖은 막아도 주소창 등으로 초점이 빠질 수 있어 직접 가둡니다.
  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    if (event.key !== 'Tab') return;
    // 비활성이거나 화면에 보이지 않는(getClientRects가 비어 있는) 요소는 뺍니다.
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (item) => !item.hasAttribute('disabled') && item.getClientRects().length > 0,
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <dialog
      ref={ref}
      className={['dialog', className].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
      onClose={handleClose}
      onKeyDown={handleKeyDown}
    >
      <div className="dialog__head">
        <h2 className="dialog__title" id={titleId}>
          {title}
        </h2>
        <button type="button" className="dialog__close" onClick={() => ref.current?.close()}>
          <span>CLOSE</span>
          <span className="visually-hidden">{title} 닫기</span>
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M2 2 L14 14 M14 2 L2 14" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
      </div>
      {/* 닫혀 있을 때는 내용을 그리지 않아, 다시 열면 폼이 처음 상태로 시작합니다. */}
      {open ? children : null}
    </dialog>
  );
}
