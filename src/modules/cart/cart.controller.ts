import { Body, Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import { Auth } from '../../common/decorator/auth.decorator.js';
import { User } from '../../common/decorator/user.decorator.js';
import type { HUser } from '../../model/user.model.js';
import { CartService } from './cart.service.js';
import { CreateCartDto, RemoveCartItemsDto } from './dto/create-cart.dto.js';

// Logged In Users
@Auth()
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  async addToCart(@User() user: HUser, @Body() createCartDto: CreateCartDto) {
    const data = await this.cartService.create(user, createCartDto);
    return { message: 'Done add to cart', data };
  }

  @Patch('items')
  async removeItems(
    @User() user: HUser,
    @Body() { productIds }: RemoveCartItemsDto,
  ) {
    const data = await this.cartService.removeItems(user, productIds);
    return { message: 'Done remove from cart', data };
  }

  @Delete()
  async remove(@User() user: HUser) {
    await this.cartService.remove(user);
    return { message: 'Done delete cart' };
  }

  @Get()
  async findOne(@User() user: HUser) {
    const data = await this.cartService.findOne(user);
    return { message: 'Done get cart', data };
  }
}
