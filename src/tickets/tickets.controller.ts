import type { FastifyReply } from 'fastify';

import { Body, Controller, Inject, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { FLAG, resultSchema, ticketSchema, type Result } from '../domain/index.js';
import { HttpStatus } from '../shared/http-status.js';
import { ApiErrorResponses, ApiZodBody, ApiZodResponse } from '../shared/openapi/api-zod.decorator.js';
import { TicketsService } from './tickets.service.js';

@Controller('tickets')
@ApiTags('tickets')
export class TicketsController {
  public constructor(@Inject(TicketsService) private readonly service: TicketsService) {}

  @Post()
  @ApiZodBody(ticketSchema)
  @ApiZodResponse(HttpStatus.OK, 'The decision, the reply and the trace', resultSchema)
  @ApiZodResponse(HttpStatus.ACCEPTED, 'Paused for a human review: the result carries the review status', resultSchema)
  @ApiZodResponse(
    HttpStatus.BAD_REQUEST,
    'The ticket is not valid: a refusal result, the model never saw it',
    resultSchema,
  )
  @ApiErrorResponses(
    [HttpStatus.PAYLOAD_TOO_LARGE, 'Body over the size limit'],
    [HttpStatus.UNSUPPORTED_MEDIA_TYPE, 'Not JSON'],
  )
  public async process(@Body() body: unknown, @Res({ passthrough: true }) reply: FastifyReply): Promise<Result> {
    const result = await this.service.process(body);
    reply.status(this.statusFor(result));
    return result;
  }

  private statusFor(result: Result): number {
    if (result.flags.includes(FLAG.INVALID_INPUT)) return HttpStatus.BAD_REQUEST;
    return result.review?.status === 'pending' ? HttpStatus.ACCEPTED : HttpStatus.OK;
  }
}
