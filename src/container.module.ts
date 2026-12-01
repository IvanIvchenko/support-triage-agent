import { Global, Module, type DynamicModule, type Provider } from '@nestjs/common';

import { ApprovalsService } from './approvals/approvals.service.js';
import type { Container } from './container.js';
import { HealthService } from './health/health.service.js';
import { TicketsService } from './tickets/tickets.service.js';

@Global()
@Module({})
export class ContainerModule {
  public static register(container: Container): DynamicModule {
    const providers: Provider[] = [
      { provide: TicketsService, useValue: container.tickets },
      { provide: HealthService, useValue: container.health },
    ];
    const exported: DynamicModule['exports'] = [TicketsService, HealthService];
    if (container.approvals) {
      providers.push({ provide: ApprovalsService, useValue: container.approvals });
      exported.push(ApprovalsService);
    }
    return { module: ContainerModule, providers, exports: exported };
  }
}
