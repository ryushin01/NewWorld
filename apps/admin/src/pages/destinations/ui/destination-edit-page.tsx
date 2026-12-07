import { useDocumentTitle, useParam } from '@admin/shared/lib';
import { ButtonLink, ErrorState, Loading, PageHead } from '@admin/shared/ui';
import { useDestinations } from '@admin/entities/destination';
import { DestinationForm } from '@admin/features/destination-form';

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
  const item = destinations.data?.find((destination) => destination.id === id);
  useDocumentTitle(item ? `${item.name} 수정` : '여행지 수정');
  return (
    <>
      <PageHead en="Edit destination" ko={item ? `${item.name} 수정` : '여행지 수정'} />
      <div className="section">
        {destinations.isPending ? <Loading /> : null}
        {destinations.error ? <ErrorState error={destinations.error} /> : null}
        {destinations.data && !item ? (
          <ButtonLink to="/destinations">여행지를 찾을 수 없습니다. 목록으로</ButtonLink>
        ) : null}
        {/* key가 바뀌면 폼을 새로 만들어, 저장된 새 값으로 기본값을 다시 채웁니다. */}
        {item ? <DestinationForm key={item.updatedAt} initial={item} /> : null}
      </div>
    </>
  );
}
