import { Body } from '@nestjs/common';
import type { z } from 'zod';

import { ZodPipe } from '../pipes/zod.pipe.js';

export const ZodBody = (schema: z.ZodType, label: string): ParameterDecorator => Body(new ZodPipe(schema, label));
