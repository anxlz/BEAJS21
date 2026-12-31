import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ICart } from '../../common/interface/cart.interface.js';
import { CartRepository } from '../../common/repository/cart.repository.js';
import { ProductRepository } from '../../common/repository/product.repository.js';
import { idText } from '../../common/utils/text.js';
import type { HProduct } from '../../model/product.model.js';
import type { HUser } from '../../model/user.model.js';
import type { CreateCartDto } from './dto/create-cart.dto.js';

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepository: CartRepository,
    private readonly productRepository: ProductRepository,
  ) {}

  // Active In Stock
  private async verifyProductStock(
    productId: string,
    quantity: number,
  ): Promise<HProduct> {
    const product = await this.productRepository.findOne({
      filter: { _id: productId, stock: { $gte: quantity } },
    });
    if (!product) {
      throw new NotFoundException('Product not found or out of stock');
    }
    return product;
  }

  // ---------- Add Or Update ----------
  async create(
    user: HUser,
    { productId, quantity }: CreateCartDto,
  ): Promise<ICart> {
    const product = await this.verifyProductStock(productId, quantity);
    const cart = await this.cartRepository.findOne({
      filter: { userId: user._id },
    });

    if (!cart) {
      try {
        const created = await this.cartRepository.createOne({
          data: {
            userId: user._id,
            products: [{ productId: product._id, quantity }],
          },
        });
        return created.toJSON();
      } catch (error) {
        // Parallel Requests
        if ((error as { code?: number }).code === 11000) {
          throw new ConflictException('Cart is busy, try again');
        }
        throw error;
      }
    }

    // Same Product Updates
    const item = cart.products.find(
      (line) => idText(line.productId) === productId,
    );
    if (item) {
      item.quantity = quantity;
    } else {
      cart.products.push({ productId: product._id, quantity });
    }
    await cart.save();
    return cart.toJSON();
  }

  // ---------- Remove Products ----------
  async removeItems(user: HUser, productIds: string[]): Promise<ICart> {
    const cart = await this.cartRepository.findOne({
      filter: { userId: user._id },
    });
    if (!cart) {
      throw new NotFoundException('Cart not exist');
    }

    const left = cart.products.filter(
      (line) => !productIds.includes(idText(line.productId)),
    );
    if (left.length === cart.products.length) {
      throw new NotFoundException('Products not in cart');
    }

    cart.products = left;
    await cart.save();
    return cart.toJSON();
  }

  // ---------- Delete Cart ----------
  async remove(user: HUser): Promise<void> {
    const cart = await this.cartRepository.deleteOne({
      filter: { userId: user._id },
    });
    if (!cart.deletedCount) {
      throw new NotFoundException('Cart not exist');
    }
  }

  // ---------- Get Cart ----------
  async findOne(user: HUser): Promise<ICart> {
    const cart = await this.cartRepository.findOne({
      filter: { userId: user._id },
      options: {
        populate: [
          {
            path: 'products.productId',
            select: '-createdBy -updatedBy -notifyUsers',
            // Archived Too
            match: { paranoid: false },
          },
        ],
      },
    });
    if (!cart) {
      throw new NotFoundException('Cart not exist');
    }

    // Skip Deleted Products
    const data = cart.toJSON();
    data.products = data.products.filter((line) => line.productId);
    return data;
  }
}
