/**
 * Whether to put the renderer, scene and camera on `window` for review scripts (draw calls, triangles):
 * always in development, and in production only when the URL asks with `?debug`.
 */
export const exposeForReview = (env: string | undefined, search: string) => env !== "production" || new URLSearchParams(search).has("debug");
