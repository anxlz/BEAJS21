import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
  RequestMethod,
} from '@nestjs/common';
import { AuthMiddleware } from '../../common/middleware/authentication.middleware.js';
import { DemoController } from './demo.controller.js';
import { DemoProductsModule } from './products/demo-products.module.js';

@Module({
  imports: [DemoProductsModule],
  controllers: [DemoController],
})
export class DemoModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Router And Exclude
    consumer
      .apply(AuthMiddleware)
      .exclude({ path: 'demo/mw/public', method: RequestMethod.GET })
      .forRoutes({ path: 'demo/mw/*splat', method: RequestMethod.ALL });
  }
}
