import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { ApprovalsModule } from './approvals/approvals.module.js';
import type { Container } from './container.js';
import { ContainerModule } from './container.module.js';
import { HealthModule } from './health/health.module.js';
import { ErrorFilter } from './shared/filters/error.filter.js';
import { TicketsModule } from './tickets/tickets.module.js';

@Module({ providers: [{ provide: APP_FILTER, useClass: ErrorFilter }] })
export class AppModule {
  public static register(container: Container): DynamicModule {
    const reviewToken = container.config.get('REVIEW_TOKEN');
    const approvals = container.approvals && reviewToken ? [ApprovalsModule.register(reviewToken)] : [];
    return {
      module: AppModule,
      imports: [ContainerModule.register(container), HealthModule, TicketsModule, ...approvals],
    };
  }
}
