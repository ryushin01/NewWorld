import { BADGE_CATALOG, BADGE_RARITY_ORDER, REGION_BADGES } from './badge-catalog';
import { DESTINATIONS } from './catalog';

jest.mock('./images', () => {
  const entry = { image: 1, imageCredit: { author: 'a', license: 'CC0', url: 'https://x' } };
  return { DESTINATION_IMAGES: new Proxy({}, { get: () => entry }) };
});

it('기념 뱃지는 36종이고 id가 겹치지 않습니다', () => {
  expect(BADGE_CATALOG).toHaveLength(36);
  expect(new Set(BADGE_CATALOG.map((badge) => badge.id)).size).toBe(BADGE_CATALOG.length);
});

it('희귀도가 높을수록 뱃지 수가 적고, 신화는 하나입니다', () => {
  const counts = BADGE_RARITY_ORDER.map(
    (rarity) => BADGE_CATALOG.filter((badge) => badge.rarity === rarity).length,
  );
  expect(counts[0]).toBe(1);
  for (let i = 1; i < counts.length; i += 1) expect(counts[i]).toBeGreaterThan(counts[i - 1]);
});

it('대륙·문화권 뱃지의 목표는 그 묶음의 여행지 수를 넘지 않습니다', () => {
  for (const badge of REGION_BADGES) {
    const total = DESTINATIONS.filter(
      (item) => item.realm === badge.tone && item.group === badge.group,
    ).length;
    expect(badge.count).toBeLessThanOrEqual(total);
    expect(badge.count).toBeGreaterThan(0);
  }
});
