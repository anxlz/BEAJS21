import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Auth } from '../../common/decorator/auth.decorator.js';
import { User } from '../../common/decorator/user.decorator.js';
import type { HUser } from '../../model/user.model.js';
import { CartService } from './cart.service.js';
import { AddToCartDto } from './dto/create.dto.js';
import { CartProductIdDto, UpdateQuantityDto } from './dto/update.dto.js';

// Logged In Users
@Auth()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@User() user: HUser) {
    const data = await this.cartService.getCart(user);
    return { message: 'Done get cart', data };
  }

  @Post()
  async addItem(@User() user: HUser, @Body() addToCartDto: AddToCartDto) {
    const data = await this.cartService.addItem(user, addToCartDto);
    return { message: 'Done add to cart', data };
  }

  // Before Id Routes
  @Delete()
  async clear(@User() user: HUser) {
    const data = await this.cartService.clear(user);
    return { message: 'Done clear cart', data };
  }

  @Patch(':productId')
  async updateQuantity(
    @User() user: HUser,
    @Param() { productId }: CartProductIdDto,
    @Body() updateQuantityDto: UpdateQuantityDto,
  ) {
    const data = await this.cartService.updateQuantity(
      user,
      productId,
      updateQuantityDto,
    );
    return { message: 'Done update cart quantity', data };
  }

  @Delete(':productId')
  async removeItem(
    @User() user: HUser,
    @Param() { productId }: CartProductIdDto,
  ) {
    const data = await this.cartService.removeItem(user, productId);
    return { message: 'Done remove from cart', data };
  }
}
