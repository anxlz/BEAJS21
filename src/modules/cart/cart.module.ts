import { Module } from '@nestjs/common';
import { CartRepository } from '../../common/repository/cart.repository.js';
import { ProductRepository } from '../../common/repository/product.repository.js';
import { CartModel } from '../../model/cart.model.js';
import { ProductModel } from '../../model/product.model.js';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';

@Module({
  imports: [CartModel, ProductModel],
  controllers: [CartController],
  providers: [CartService, CartRepository, ProductRepository],
})
export class CartModule {}
