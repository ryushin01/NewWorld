// 목록을 CSV 파일로 내려받는 도구. 서버 없이 브라우저 안에서 만들어 데모·오프라인에서도 됩니다.

type Cell = string | number;

/** 칸 하나를 CSV 규칙(RFC 4180)에 맞게 적습니다. */
const escapeCell = (cell: Cell) => {
  let text = String(cell);
  // 스프레드시트가 수식으로 실행하지 않도록, =·+·-·@로 시작하는 글자 칸은 작은따옴표를 앞에 둡니다(CSV 인젝션 방지).
  if (typeof cell === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  // 쉼표·따옴표·줄바꿈이 있으면 큰따옴표로 감싸고, 안의 큰따옴표는 두 번 적습니다.
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** 머리글과 행들을 CSV 글자로 만듭니다. 줄 끝은 CRLF입니다. */
export const toCsv = (header: string[], rows: Cell[][]) =>
  [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');

/** CSV를 파일로 내려받습니다. 엑셀이 한글을 UTF-8로 읽도록 맨 앞에 BOM을 붙입니다. */
export function downloadCsv(fileName: string, header: string[], rows: Cell[][]) {
  const blob = new Blob(['\uFEFF', toCsv(header, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  // 내려받기가 시작된 뒤 임시 주소를 풀어 메모리를 돌려줍니다.
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
