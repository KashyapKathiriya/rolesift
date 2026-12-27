import { describe, expect, it } from 'vitest';
import { limiter } from '../src/limit.ts';

describe('limiter', () => {
  it('runs only so many at once, queues some and refuses the rest', async () => {
    const run = limiter(1, 1);
    let release!: () => void;
    const order: number[] = [];
    const first = run(() => new Promise<void>((r) => { release = () => { order.push(1); r(); }; }));
    const second = run(async () => { order.push(2); });
    await expect(run(async () => {})).rejects.toMatchObject({ statusCode: 429 });
    release();
    await Promise.all([first, second]);
    await run(async () => { order.push(3); });
    expect(order).toEqual([1, 2, 3]);
  });
});
