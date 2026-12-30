import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { WatchInterceptor } from '../../../common/interceptor/watch.interceptor.js';
import { ZodValidationPipe } from '../../../common/pipe/zod-validation.pipe.js';
import {
  createDemoProductSchema,
  type CreateDemoProductDto,
} from './dto/create-product.dto.js';
import {
  updateDemoProductSchema,
  type UpdateDemoProductDto,
} from './dto/update-product.dto.js';
import { DemoProductsService } from './demo-products.service.js';

@UseInterceptors(WatchInterceptor)
@Controller('products')
export class DemoProductsController {
  constructor(private readonly productsService: DemoProductsService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createDemoProductSchema))
    dto: CreateDemoProductDto,
  ) {
    const product = this.productsService.create(dto);
    return { message: 'Product Created', product };
  }

  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('inStock', new DefaultValuePipe(false), ParseBoolPipe)
    inStock = false,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit = 10,
  ) {
    return this.productsService.findAll(search, inStock, page, limit);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return { product: this.productsService.findOne(id) };
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateDemoProductSchema))
    dto: UpdateDemoProductDto,
  ) {
    const product = this.productsService.update(id, dto);
    return { message: 'Product Updated', product };
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    this.productsService.remove(id);
    return { message: 'Product Deleted' };
  }
}
