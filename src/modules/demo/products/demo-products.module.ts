import { Module } from '@nestjs/common';
import { DemoProductsController } from './demo-products.controller.js';
import { DemoProductsService } from './demo-products.service.js';

@Module({
  controllers: [DemoProductsController],
  providers: [DemoProductsService],
  exports: [DemoProductsService],
})
export class DemoProductsModule {}
