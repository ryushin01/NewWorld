import { formatDate, formatNumber, Link, useDocumentTitle, useParam } from '@admin/shared/lib';
import {
  ArticleList,
  ArticleRow,
  ButtonLink,
  Empty,
  ErrorState,
  Loading,
  PageHead,
  Tile,
} from '@admin/shared/ui';
import { useCourses } from '@admin/entities/course';
import { useDestinations } from '@admin/entities/destination';
import { CourseForm } from '@admin/features/course-form';
import { HiddenToggle } from '@admin/features/toggle-hidden';

/** 코스 목록. 들르는 여행지는 이름으로 바꿔 '→'로 잇습니다. */
export function CoursesPage() {
  useDocumentTitle('전설의 현장 코스');
  const courses = useCourses();
  const destinations = useDestinations();
  // 여행지가 지워졌거나 아직 불러오지 못했으면 id를 그대로 보여 줍니다.
  const nameOf = (id: string) => destinations.data?.find((item) => item.id === id)?.name ?? id;
  return (
    <>
      <PageHead en="Courses" ko="전설의 현장 코스">
        <ButtonLink to="/courses/new">코스 추가</ButtonLink>
      </PageHead>
      <div className="section">
        <p className="section__intro">
          실존 유적과 전설의 땅을 잇는 추천 코스입니다. 코스의 여행지를 모두 인증하면 앱이 ‘○○ 완주’
          기념 뱃지를 줍니다.
        </p>
        {/* 불러오는 중, 오류, 빈 목록 상태를 차례로 보여 줍니다. */}
        {courses.isPending ? <Loading /> : null}
        {courses.error ? <ErrorState error={courses.error} /> : null}
        {courses.data && !courses.data.length ? <Empty>코스가 없습니다.</Empty> : null}
        {/* 코스마다 한 행입니다. 숨긴 코스는 흐리게 보입니다. */}
        <ArticleList label="코스 목록">
          {courses.data?.map((course) => (
            <ArticleRow
              key={course.id}
              muted={course.hidden}
              // 글자 타일 썸네일입니다. 숨긴 코스는 회색, 아니면 환상 세계 색입니다.
              thumb={<Tile label={course.title} tone={course.hidden ? 'muted' : 'fantasy'} />}
              // 행에 나란히 보이는 칸입니다(영문 라벨은 장식). 들르는 곳 수는 천 단위 서식으로 보입니다.
              columns={[
                { label: 'Stops', value: `${formatNumber(course.stops.length)}곳` },
                { label: 'ID', value: <code>{course.id}</code> },
                { label: 'Updated', value: formatDate(course.updatedAt) },
              ]}
              title={
                <>
                  {/* id에 특수문자가 있어도 주소가 깨지지 않게 encodeURIComponent로 넣습니다. */}
                  <Link to={`/courses/${encodeURIComponent(course.id)}/edit`} className="row__link">
                    {course.title}
                    {/* 숨긴 코스에는 '숨김' 태그를 붙입니다. */}
                    {course.hidden ? <span className="tag">숨김</span> : null}
                  </Link>
                  {/* 들르는 여행지를 이름으로 바꿔 → 로 잇습니다. */}
                  <p className="row__sub">{course.stops.map(nameOf).join(' → ')}</p>
                </>
              }
              // 행의 숨기기·다시 보이기 버튼
              actions={
                <HiddenToggle
                  kind="course"
                  id={course.id}
                  name={course.title}
                  hidden={course.hidden}
                />
              }
            />
          ))}
        </ArticleList>
      </div>
    </>
  );
}

/** 새 코스 추가 화면 */
export function CourseNewPage() {
  useDocumentTitle('코스 추가');
  return (
    <>
      <PageHead en="New course" ko="코스 추가" />
      <div className="section">
        <CourseForm />
      </div>
    </>
  );
}

/** 주소의 :id로 코스를 찾아 수정 폼을 엽니다. */
export function CourseEditPage() {
  const id = useParam('id');
  const courses = useCourses();
  // 주소의 id와 같은 코스입니다. 목록을 못 받았거나 없는 id이면 undefined입니다.
  const course = courses.data?.find((item) => item.id === id);
  useDocumentTitle(course ? `${course.title} 코스 수정` : '코스 수정');
  return (
    <>
      <PageHead en="Edit course" ko={course ? `${course.title} 수정` : '코스 수정'} />
      <div className="section">
        {courses.isPending ? <Loading /> : null}
        {courses.error ? <ErrorState error={courses.error} /> : null}
        {/* 목록은 왔는데 그 id의 코스가 없는 경우입니다. */}
        {courses.data && !course ? (
          <ButtonLink to="/courses">코스를 찾을 수 없습니다. 목록으로</ButtonLink>
        ) : null}
        {/* key가 바뀌면 폼을 새로 만들어, 저장된 새 값으로 기본값을 다시 채웁니다. */}
        {course ? <CourseForm key={course.updatedAt} initial={course} /> : null}
      </div>
    </>
  );
}
