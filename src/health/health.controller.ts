import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';

import { HealthService } from './health.service.js';
import { HttpStatus } from '../shared/http-status.js';
import { ApiErrorResponses, ApiZodResponse } from '../shared/openapi/api-zod.decorator.js';

const healthResponseSchema = z.object({ status: z.string(), llm: z.string() });

@Controller('health')
@ApiTags('health')
export class HealthController {
  public constructor(@Inject(HealthService) private readonly service: HealthService) {}

  @Get()
  @ApiZodResponse(HttpStatus.OK, 'The service and its model are up', healthResponseSchema)
  @ApiErrorResponses([HttpStatus.SERVICE_UNAVAILABLE, 'The database is not reachable'])
  public async check() {
    return this.service.check();
  }
}
