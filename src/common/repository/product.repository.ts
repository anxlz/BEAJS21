import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { IProduct } from '../interface/product.interface.js';
import { Product } from '../../model/product.model.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class ProductRepository extends BaseRepository<IProduct> {
  constructor(
    @InjectModel(Product.name)
    protected override readonly model: Model<IProduct>,
  ) {
    super(model);
  }
}
