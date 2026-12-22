/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
declare const __VERSION__: string;
/** True when the site has Badda's own server behind it (BADDA_API=1 at build time). */
declare const __SERVER__: boolean;
/** True when that server can also ask a language model (BADDA_AI=1 at build time). */
declare const __HELPER__: boolean;
