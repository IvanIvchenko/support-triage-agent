import { Controller, Get, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';

import { resultSchema, reviewAnswerSchema, type ReviewAnswer } from '../domain/index.js';
import { ZodBody } from '../shared/decorators/zod-body.decorator.js';
import { HttpStatus } from '../shared/http-status.js';
import { ApiErrorResponses, ApiZodBody, ApiZodResponse } from '../shared/openapi/api-zod.decorator.js';
import { ApprovalsService } from './approvals.service.js';
import { ReviewTokenGuard } from './review-token.guard.js';
import { pendingReviewsResponseSchema, reviewResponseSchema } from './typedef.js';

const ReviewIdParam = () => ApiParam({ name: 'id', type: String, description: 'The review id' });

@Controller('reviews')
@ApiTags('reviews')
@ApiBearerAuth()
@UseGuards(ReviewTokenGuard)
@ApiErrorResponses([HttpStatus.UNAUTHORIZED, 'Missing or wrong review token'])
export class ApprovalsController {
  public constructor(@Inject(ApprovalsService) private readonly service: ApprovalsService) {}

  @Get()
  @ApiZodResponse(HttpStatus.OK, 'Escalations waiting for a person', pendingReviewsResponseSchema)
  public async pending() {
    return { reviews: await this.service.pending() };
  }

  @Get(':id')
  @ReviewIdParam()
  @ApiZodResponse(HttpStatus.OK, 'One escalation and where it stands', reviewResponseSchema)
  @ApiErrorResponses([HttpStatus.NOT_FOUND, 'No such review'])
  public async get(@Param('id') id: string) {
    const { reviewId, ticketId, status, request: escalation } = await this.service.get(id);
    return { reviewId, ticketId, status, escalation };
  }

  @Post(':id/decision')
  @ReviewIdParam()
  @HttpCode(HttpStatus.OK)
  @ApiZodBody(reviewAnswerSchema)
  @ApiZodResponse(HttpStatus.OK, 'The ticket result after the answer was applied', resultSchema)
  @ApiErrorResponses(
    [HttpStatus.BAD_REQUEST, 'The answer is not valid'],
    [HttpStatus.NOT_FOUND, 'No such review'],
    [HttpStatus.CONFLICT, 'Not waiting for an answer, or already answered'],
  )
  public async decide(@Param('id') id: string, @ZodBody(reviewAnswerSchema, 'review answer') answer: ReviewAnswer) {
    return this.service.decide(id, answer);
  }
}
