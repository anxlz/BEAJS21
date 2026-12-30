import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ICart } from '../interface/cart.interface.js';
import { Cart } from '../../model/cart.model.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class CartRepository extends BaseRepository<ICart> {
  constructor(
    @InjectModel(Cart.name) protected override readonly model: Model<ICart>,
  ) {
    super(model);
  }
}
