import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

import { BusinessLogicError } from '../errors/business-logic-error.js';
import { ErrorCodes } from '../errors/error-codes.js';

export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  public constructor(
    private readonly schema: T,
    private readonly label: string,
  ) {}

  public transform(value: unknown): z.infer<T> {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ');
      throw new BusinessLogicError(`Invalid ${this.label}: ${problems}`, ErrorCodes.INVALID_REQUEST);
    }
    return parsed.data;
  }
}
