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
    // 이미 열려 있는데 showModal을 또 부르면 오류라 상태를 확인합니다.
    if (open && !dialog.open) {
      trigger.current = document.activeElement;
      // showModal: 바깥을 비활성으로 만들고 Escape로 닫을 수 있는 모달로 엽니다.
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Escape·닫기 버튼·코드로 닫혀도 모두 close 이벤트로 이곳에 옵니다.
  const handleClose = () => {
    // 부모의 open 상태를 닫힘으로 맞춥니다.
    onClose();
    const target = trigger.current;
    // 초점 복귀를 막는 경우(다른 화면으로 이동 등)에는 여기서 끝냅니다.
    if (shouldRestoreFocus && !shouldRestoreFocus()) return;
    // 트리거가 화면에서 사라졌으면(isConnected가 false) 초점을 줄 수 없습니다.
    if (target instanceof HTMLElement && target.isConnected) target.focus();
  };

  // Tab이 마지막 칸에서 처음 칸으로, Shift+Tab이 처음에서 마지막으로 돌게 합니다.
  // 브라우저는 모달 밖은 막아도 주소창 등으로 초점이 빠질 수 있어 직접 가둡니다.
  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    // Tab 말고 다른 키는 브라우저 기본 동작에 맡깁니다.
    if (event.key !== 'Tab') return;
    // 비활성이거나 화면에 보이지 않는(getClientRects가 비어 있는) 요소는 뺍니다.
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (item) => !item.hasAttribute('disabled') && item.getClientRects().length > 0,
    );
    // 이동 경계가 되는 처음·마지막 칸입니다.
    const first = items[0];
    const last = items[items.length - 1];
    // 초점을 받을 칸이 하나도 없으면 가둘 것이 없습니다.
    if (!first || !last) return;
    // 지금 초점이 있는 요소입니다.
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      // 처음 칸에서 Shift+Tab(또는 초점이 밖에 있을 때)이면 마지막 칸으로 보냅니다.
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      // 마지막 칸에서 Tab(또는 초점이 밖에 있을 때)이면 처음 칸으로 보냅니다.
      first.focus();
    }
  };

  return (
    <dialog
      ref={ref}
      className={['dialog', className].filter(Boolean).join(' ')}
      // 제목(h2)을 대화상자의 이름으로 삼아 스크린 리더가 제목을 읽게 합니다.
      aria-labelledby={titleId}
      onClose={handleClose}
      onKeyDown={handleKeyDown}
    >
      <div className="dialog__head">
        <h2 className="dialog__title" id={titleId}>
          {title}
        </h2>
        {/* close()가 close 이벤트를 일으켜 handleClose가 초점 복귀까지 처리합니다. */}
        <button type="button" className="dialog__close" onClick={() => ref.current?.close()}>
          {/* 화면에는 영문 CLOSE, 스크린 리더에는 한국어 이름을 줍니다. */}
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
