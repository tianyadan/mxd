// Keep the original direct invocation available to IDE launch configurations.
import { buildWeb } from './build-web.mjs';
import { tsImport } from 'tsx/esm/api';
await buildWeb();
await tsImport('../server/main.ts', import.meta.url);
