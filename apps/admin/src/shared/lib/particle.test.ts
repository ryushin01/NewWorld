import { expect, it } from 'vitest';
import { withParticle } from './particle';

it('받침에 따라 조사를 고릅니다', () => {
  expect(withParticle('샴발라의 문', '을/를')).toBe('샴발라의 문을');
  expect(withParticle('스톤헨지', '을/를')).toBe('스톤헨지를');
  expect(withParticle('이름', '은/는')).toBe('이름은');
  expect(withParticle('위도', '은/는')).toBe('위도는');
});

it('한글로 끝나지 않으면 받침을 알 수 없어 둘 다 적습니다', () => {
  expect(withParticle('Stonehenge', '을/를')).toBe('Stonehenge을(를)');
  expect(withParticle('', '은/는')).toBe('은(는)');
});
