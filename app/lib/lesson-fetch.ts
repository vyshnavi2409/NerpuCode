// Generation requests have no server-side write effects. Retry a temporary
// connection/gateway failure once, but never retry a cancellation or an API error.
export async function fetchLesson(
  url: string,
  init: RequestInit,
  request: typeof fetch = fetch,
  pause: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve, 700)),
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    init.signal?.throwIfAborted();
    let response: Response;
    try {
      response = await request(url, init);
    } catch (error) {
      init.signal?.throwIfAborted();
      if (!(error instanceof TypeError)) throw error;
      if (attempt > 0 || (typeof navigator !== "undefined" && navigator.onLine === false)) {
        throw new Error("Could not connect to the tutor. Check your internet connection, then try again.");
      }
      await pause();
      continue;
    }
    if (attempt === 0 && [502, 503, 504].includes(response.status) &&
        !response.headers.get("content-type")?.includes("application/json")) {
      await pause();
      continue;
    }
    return response;
  }
}
