import { describe, expect, it } from 'vitest';
import { ROUTES } from './routes';

describe('어드민 화면 경로', () => {
  it('모든 화면의 코드를 받아 올 수 있다', async () => {
    const modules = await Promise.all(ROUTES.map((route) => route.load()));
    expect(modules).toHaveLength(ROUTES.length);
    for (const loaded of modules) expect(loaded).toBeTruthy();
  });
});
