import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiResponse } from '@nestjs/swagger';
import { z } from 'zod';

import { jsonSchemaOf } from './json-schema.util.js';

export const errorBodySchema = z.object({ code: z.string(), message: z.string() });

export const ApiZodBody = (schema: z.ZodType) => ApiBody({ schema: jsonSchemaOf(schema, 'input') });

export const ApiZodResponse = (status: number, description: string, schema: z.ZodType) =>
  ApiResponse({ status, description, schema: jsonSchemaOf(schema, 'output') });

export const ApiErrorResponses = (...errors: readonly (readonly [status: number, description: string])[]) =>
  applyDecorators(...errors.map(([status, description]) => ApiZodResponse(status, description, errorBodySchema)));
