import type { EngineAdapter } from '@badda/core';
import { exactArithmetic } from './arithmetic/exact';
import { canvasCodec } from './image-codec/canvas';
import { jsquashCodec } from './image-codec/jsquash';
import { rulesIntent } from './intent/rules';

/** Every adapter in the app. Add yours here; engines.config.ts decides which one runs. */
export const adapters = [rulesIntent, jsquashCodec, canvasCodec, exactArithmetic] as unknown as EngineAdapter[];
export { engineConfig } from './engines.config';
