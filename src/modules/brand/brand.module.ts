import { Module } from '@nestjs/common';
import { BrandRepository } from '../../common/repository/brand.repository.js';
import { CategoryRepository } from '../../common/repository/category.repository.js';
import { ProductRepository } from '../../common/repository/product.repository.js';
import { BrandModel } from '../../model/brand.model.js';
import { CategoryModel } from '../../model/category.model.js';
import { ProductModel } from '../../model/product.model.js';
import { BrandController } from './brand.controller.js';
import { BrandService } from './brand.service.js';

@Module({
  imports: [BrandModel, CategoryModel, ProductModel],
  controllers: [BrandController],
  providers: [
    BrandService,
    BrandRepository,
    CategoryRepository,
    ProductRepository,
  ],
})
export class BrandModule {}
