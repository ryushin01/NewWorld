// 어드민의 시작점. index.html의 #root에 React 앱을 붙입니다.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadBackend } from '@admin/shared/api';
import { App } from './app/app';
// CSS는 이 순서대로 쌓입니다(글꼴 → 기본 → 배치 → 부품 → 화면). 뒤 파일이 앞 파일을 덮습니다.
import './app/styles/fonts.css';
import './app/styles/base.css';
import './app/styles/layout.css';
import './app/styles/components.css';
import './app/styles/pages.css';

const container = document.getElementById('root');
// 시작 요소가 없으면 그릴 곳이 없으므로 바로 멈춥니다.
if (!container) throw new Error('#root가 없습니다.');
const root = createRoot(container);

// 데모·Supabase 중 맞는 백엔드를 먼저 불러온 뒤 그립니다. 화면 안에서는 백엔드가 늘 준비된 상태입니다.
// StrictMode는 개발 중에만 effect를 두 번 실행해 정리(cleanup) 누락 같은 실수를 드러냅니다.
loadBackend()
  .then((backend) =>
    root.render(
      <StrictMode>
        <App backend={backend} />
      </StrictMode>,
    ),
  )
  // 코드 조각을 받지 못하면(배포 직후 옛 파일 등) 빈 화면 대신 안내를 보여 줍니다.
  .catch(() => {
    container.textContent = '어드민을 불러오지 못했습니다. 새로고침해 주세요.';
  });
