/**
 * Caps how much expensive work runs at once, whoever asks. Per-address rate limits
 * can be dodged by calling the API directly with a forged forwarding header; this cannot.
 */
export function limiter(concurrency: number, queue: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (active >= concurrency) {
      if (waiting.length >= queue) throw Object.assign(new Error('Busy right now. Try again in a moment.'), { statusCode: 429 });
      // The finishing call hands its slot straight to us, so `active` is unchanged.
      await new Promise<void>((resolve) => waiting.push(resolve));
    } else active++;
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}
