// Feature Flag Rollout Lab is a 100% static app (React + TypeScript in the browser, no backend).
// This Worker only exists to serve the pre-built static assets from the Cloudflare account's
// Workers quota (Pages projects on this account are at their limit; see BRIEF.md §6). It performs
// no server-side logic and never sees any visitor payload — everything is evaluated client-side.
export default {
  fetch: (request, env) => env.ASSETS.fetch(request),
};
