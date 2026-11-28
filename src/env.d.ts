/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/preact" />
/// <reference types="vite-plugin-pwa/client" />
declare module '*.json' { const v: any; export default v; }
declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url' { const u: string; export default u; }
