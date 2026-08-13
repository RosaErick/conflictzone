// Static SPA: no SSR runtime. Every route renders on the client; `/sobre`
// overrides this to prerender itself to real HTML (see its +page.ts).
export const ssr = false;
export const prerender = false;
