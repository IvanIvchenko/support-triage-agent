import { createHash, timingSafeEqual } from 'node:crypto';

import type { FastifyRequest } from 'fastify';

import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';

import { REVIEW_TOKEN } from './constants.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

@Injectable()
export class ReviewTokenGuard implements CanActivate {
  public constructor(@Inject(REVIEW_TOKEN) private readonly token: string) {}

  public canActivate(context: ExecutionContext): boolean {
    const header = context.switchToHttp().getRequest<FastifyRequest>().headers.authorization ?? '';
    const supplied = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!timingSafeEqual(digest(supplied), digest(this.token))) {
      throw new BusinessLogicError('A valid review token is required.', ErrorCodes.REVIEW_UNAUTHORIZED);
    }
    return true;
  }
}
