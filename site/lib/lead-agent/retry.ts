export class RetryableError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Tries again after a short wait, then a longer one. Only for errors that say
// "nothing happened, try later". Anything else is thrown straight away.
export async function withRetry<T>(call: () => Promise<T>, waits = [1000, 4000]): Promise<T> {
  for (const wait of waits) {
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof RetryableError)) throw error;
      await sleep(wait);
    }
  }
  return call();
}
