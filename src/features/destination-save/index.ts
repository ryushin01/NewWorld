// 카탈로그 여행지를 내 장소로 저장(가고 싶어요, 기록 연결)하는 기능의 공개 입구입니다.

export { mergeCatalogPlaces, savedByCatalogId } from './model/merge';
export { useEnsureCatalogPlace, useToggleWish } from './model/use-destination-save';
