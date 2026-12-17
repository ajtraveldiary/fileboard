/// <reference types="vite-plugin-pwa/react" />

// Vendored ReUI code (filters, cascader) checks `process.env.NODE_ENV`. Vite
// replaces that expression at dev and build time, so only the type is needed;
// @types/node would bring Node globals into browser code.
declare const process: { env: { NODE_ENV?: string } }
