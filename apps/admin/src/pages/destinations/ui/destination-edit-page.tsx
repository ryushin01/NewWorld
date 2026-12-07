import { useDocumentTitle, useParam } from '@admin/shared/lib';
import { ButtonLink, ErrorState, Loading, PageHead } from '@admin/shared/ui';
import { useDestinations } from '@admin/entities/destination';
import { DestinationForm } from '@admin/features/destination-form';

/** 새 여행지 추가 화면 */
export function DestinationNewPage() {
  useDocumentTitle('여행지 추가');
  return (
    <>
      <PageHead en="New destination" ko="여행지 추가" />
      <div className="section">
        <DestinationForm />
      </div>
    </>
  );
}

/** 주소의 :id로 여행지를 찾아 수정 폼을 엽니다. */
export function DestinationEditPage() {
  const id = useParam('id');
  const destinations = useDestinations();
  // 주소의 id와 같은 여행지. 목록을 아직 못 받았거나 없는 id이면 undefined입니다.
  const item = destinations.data?.find((destination) => destination.id === id);
  useDocumentTitle(item ? `${item.name} 수정` : '여행지 수정');
  return (
    <>
      <PageHead en="Edit destination" ko={item ? `${item.name} 수정` : '여행지 수정'} />
      <div className="section">
        {/* 불러오는 중, 오류, 빈 목록 상태를 차례로 보여 줍니다. */}
        {destinations.isPending ? <Loading /> : null}
        {destinations.error ? <ErrorState error={destinations.error} /> : null}
        {/* 목록은 왔는데 그 id의 여행지가 없는 경우입니다. */}
        {destinations.data && !item ? (
          <ButtonLink to="/destinations">여행지를 찾을 수 없습니다. 목록으로</ButtonLink>
        ) : null}
        {/* key가 바뀌면 폼을 새로 만들어, 저장된 새 값으로 기본값을 다시 채웁니다. */}
        {item ? <DestinationForm key={item.updatedAt} initial={item} /> : null}
      </div>
    </>
  );
}
