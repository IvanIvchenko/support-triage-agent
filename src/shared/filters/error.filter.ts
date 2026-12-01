import type { FastifyReply, FastifyRequest } from 'fastify';

import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';

import { BusinessLogicError } from '../errors/business-logic-error.js';
import { ErrorCodes } from '../errors/error-codes.js';
import { HttpStatus } from '../http-status.js';
import { Logger } from '../logger/logger.js';

interface FrameworkError extends Error {
  statusCode?: number;
  code?: string;
}

const CLIENT_ERROR_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'METHOD_NOT_ALLOWED',
  [HttpStatus.CONFLICT]: 'CONFLICT',
};
const UNKNOWN_CLIENT_ERROR = 'CLIENT_ERROR';

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  public catch(thrown: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const reply = context.getResponse<FastifyReply>();
    const request = context.getRequest<FastifyRequest>();

    if (thrown instanceof BusinessLogicError) {
      if (thrown.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
        this.logger.error('Business error', { err: thrown.message, code: thrown.code, extra: thrown.extra });
      }
      void reply.status(thrown.status).send({ code: thrown.code, message: thrown.message });
      return;
    }

    if (thrown instanceof HttpException && thrown.getStatus() === ErrorCodes.NOT_FOUND.status) {
      void reply
        .status(ErrorCodes.NOT_FOUND.status)
        .send({ code: ErrorCodes.NOT_FOUND.code, message: 'Route not found' });
      return;
    }

    const cause = thrown instanceof HttpException ? thrown.cause : undefined;
    const error: FrameworkError =
      cause instanceof Error ? cause : thrown instanceof Error ? thrown : new Error(String(thrown));
    const status =
      thrown instanceof HttpException ? thrown.getStatus() : (error.statusCode ?? HttpStatus.INTERNAL_SERVER_ERROR);
    if (status < HttpStatus.INTERNAL_SERVER_ERROR) {
      void reply
        .status(status)
        .send({ code: error.code ?? CLIENT_ERROR_CODES[status] ?? UNKNOWN_CLIENT_ERROR, message: error.message });
      return;
    }

    request.log.error({ err: error }, 'Unhandled exception');
    void reply
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .send({ code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' });
  }
}
