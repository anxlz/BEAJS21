import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ICategory } from '../interface/category.interface.js';
import { Category } from '../../model/category.model.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class CategoryRepository extends BaseRepository<ICategory> {
  constructor(
    @InjectModel(Category.name)
    protected override readonly model: Model<ICategory>,
  ) {
    super(model);
  }
}
