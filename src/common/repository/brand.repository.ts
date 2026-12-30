import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { IBrand } from '../interface/brand.interface.js';
import { Brand } from '../../model/brand.model.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class BrandRepository extends BaseRepository<IBrand> {
  constructor(
    @InjectModel(Brand.name) protected override readonly model: Model<IBrand>,
  ) {
    super(model);
  }
}
