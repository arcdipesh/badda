import type { EngineAdapter } from '@badda/core';
import { canvasCodec } from './image-codec/canvas';
import { mozjpegCodec } from './image-codec/mozjpeg';
import { rulesIntent } from './intent/rules';

/** Every adapter in the app. Add yours here; engines.config.ts decides which one runs. */
export const adapters = [rulesIntent, mozjpegCodec, canvasCodec] as unknown as EngineAdapter[];
export { engineConfig } from './engines.config';
