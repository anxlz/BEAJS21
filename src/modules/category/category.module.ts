import { Module } from '@nestjs/common';
import { BrandRepository } from '../../common/repository/brand.repository.js';
import { CategoryRepository } from '../../common/repository/category.repository.js';
import { ProductRepository } from '../../common/repository/product.repository.js';
import { BrandModel } from '../../model/brand.model.js';
import { CategoryModel } from '../../model/category.model.js';
import { ProductModel } from '../../model/product.model.js';
import { CategoryController } from './category.controller.js';
import { CategoryService } from './category.service.js';

@Module({
  imports: [BrandModel, CategoryModel, ProductModel],
  controllers: [CategoryController],
  providers: [
    CategoryService,
    BrandRepository,
    CategoryRepository,
    ProductRepository,
  ],
})
export class CategoryModule {}
