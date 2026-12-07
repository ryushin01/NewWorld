import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import type { Destination } from '@/entities/destination';
import { placeKeys } from '@/entities/place';
import { backend, type Place } from '@/shared/api';
import { savedByCatalogId, toCatalogPlace, toCatalogPlaceInput } from './merge';

/**
 * 화면의 목록은 아직 로딩 중이거나 오래되었을 수 있어, 저장 직전에 새로 조회합니다.
 * 그러지 않으면 이미 저장한 여행지를 다시 만들어 기록이 다른 행으로 흩어집니다.
 */
const findSaved = async (destination: Destination) =>
  savedByCatalogId(await backend.places.list()).get(destination.id);

/** 하트를 눌렀을 때 캐시에 바로 보여 줄 목록. 저장된 행이 있으면 하트만 뒤집고, 없으면 하트 켠 새 행을 더합니다. */
const toggled = (places: Place[], destination: Destination): Place[] =>
  places.some((place) => place.catalogId === destination.id)
    ? places.map((place) =>
        // 하트(wishlisted)만 반대로 바꾸고 나머지 칸은 그대로 둡니다.
        place.catalogId === destination.id ? { ...place, wishlisted: !place.wishlisted } : place,
      )
    : [...places, toCatalogPlace(destination, true)];

/** 빠르게 두 번 눌러도 장소가 두 개 생기지 않도록 여행지별로 잠급니다. */
export const useToggleWish = () => {
  const client = useQueryClient();
  // 여러 여행지를 연달아 누를 수 있게 잠금을 여행지 id마다 따로 둡니다.
  const locks = useRef(new Set<string>());
  const toggle = useMutation({
    mutationFn: async (destination: Destination) => {
      // 이미 저장한 여행지인지 서버에서 새로 확인합니다.
      const saved = await findSaved(destination);
      // 없으면 하트를 켠 새 장소로 만듭니다.
      if (!saved) return backend.places.create(toCatalogPlaceInput(destination, true));
      // 저장할 수 없는 칸(서버가 정하는 값)을 꺼내 버리고 나머지(...input)만 고치기 입력으로 씁니다.
      const { id, recordCount, lastVisitedAt, createdAt, ...input } = saved;
      // 있으면 하트만 뒤집어 고칩니다.
      return backend.places.update(id, { ...input, wishlisted: !saved.wishlisted });
    },
    // 서버 응답을 기다리지 않고 하트부터 바꿉니다. 실패하면 되돌립니다(낙관적 업데이트).
    // onMutate는 요청을 보내기 직전에 불립니다. 진행 중인 조회가 방금 바꾼 캐시를 덮어쓰지 않게 먼저 취소합니다.
    onMutate: async (destination: Destination) => {
      await client.cancelQueries({ queryKey: placeKeys.all });
      const previous = client.getQueryData<Place[]>(placeKeys.all);
      // 캐시에 목록이 있을 때만 즉시 바꿔 보입니다.
      if (previous) client.setQueryData(placeKeys.all, toggled(previous, destination));
      // onError가 되돌릴 수 있게 바꾸기 전 목록을 문맥으로 넘깁니다.
      return { previous };
    },
    onError: (_error, _destination, context) => {
      // 실패하면 바꾸기 전 목록으로 되돌립니다.
      if (context?.previous) client.setQueryData(placeKeys.all, context.previous);
    },
    // 성공·실패와 관계없이 끝나면 서버 값으로 목록을 다시 받아 맞춥니다. 가고 싶어요는 장소 목록에만 들어갑니다.
    onSettled: () => client.invalidateQueries({ queryKey: placeKeys.all }),
  });
  return (destination: Destination, options?: { onError?: (error: unknown) => void }) => {
    // 같은 여행지가 처리 중이면 두 번째 누름을 무시합니다.
    if (locks.current.has(destination.id)) return;
    locks.current.add(destination.id);
    // mutate의 둘째 인자로 이번 호출에만 쓰는 onError·onSettled를 넘길 수 있습니다.
    toggle.mutate(destination, {
      onError: options?.onError,
      // 성공·실패와 관계없이 끝나면 잠금을 풉니다.
      onSettled: () => locks.current.delete(destination.id),
    });
  };
};

/** 기록을 처음 저장할 때 여행지를 장소로 등록하고 그 id를 돌려줍니다. 이미 있으면 그 id를 씁니다. */
export const useEnsureCatalogPlace = () => {
  const client = useQueryClient();
  return async (destination: Destination) => {
    const saved = await findSaved(destination);
    // 이미 있으면 새로 만들지 않고 그 id를 씁니다.
    if (saved) return saved.id;
    const created = await backend.places.create(toCatalogPlaceInput(destination, false));
    await client.invalidateQueries({ queryKey: placeKeys.all });
    // 새 장소가 목록에 보이도록 위에서 캐시를 무효화한 뒤 id를 돌려줍니다.
    return created.id;
  };
};
