/** 웹 데모: 공유 창이나 파일 폴더 대신 브라우저 내려받기로 파일을 건넵니다. */
export const downloadOnWeb = (blob: Blob, name: string) => {
  // 메모리의 파일을 가리키는 임시 주소(blob:…)를 만듭니다.
  const url = URL.createObjectURL(blob);
  // 화면에 붙이지 않은 링크에 download 속성을 주고 눌러, 그 이름으로 내려받게 합니다.
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // 임시 주소는 다 쓰면 풀어야 메모리가 돌아옵니다. 내려받기가 시작되기 전에 풀면 실패하는 브라우저가 있어 1초 뒤에 풉니다.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
