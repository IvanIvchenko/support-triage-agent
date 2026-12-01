import { Module, type DynamicModule } from '@nestjs/common';

import { ApprovalsController } from './approvals.controller.js';
import { REVIEW_TOKEN } from './constants.js';
import { ReviewTokenGuard } from './review-token.guard.js';

@Module({})
export class ApprovalsModule {
  public static register(reviewToken: string): DynamicModule {
    return {
      module: ApprovalsModule,
      controllers: [ApprovalsController],
      providers: [{ provide: REVIEW_TOKEN, useValue: reviewToken }, ReviewTokenGuard],
    };
  }
}
