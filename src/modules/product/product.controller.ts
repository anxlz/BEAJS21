import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Auth } from '../../common/decorator/auth.decorator.js';
import { User } from '../../common/decorator/user.decorator.js';
import { RoleEnum } from '../../common/enum/user.enum.js';
import { MulterInterceptor } from '../../common/interceptor/multer.interceptor.js';
import {
  fileValidation,
  localFileUpload,
} from '../../common/utils/multer/local.multer.js';
import type { HUser } from '../../model/user.model.js';
import { CreateProductDto } from './dto/create.dto.js';
import {
  ChangeProductStatusDto,
  FindAllProductsDto,
  ProductIdDto,
  UpdateProductDto,
} from './dto/update.dto.js';
import { ProductService, type ProductFiles } from './product.service.js';

// Image And Gallery
const productFiles = FileFieldsInterceptor(
  [
    { name: 'image', maxCount: 1 },
    { name: 'gallery', maxCount: 5 },
  ],
  localFileUpload(),
);

@Controller('product')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  // ---------- Create ----------
  @Auth(RoleEnum.ADMIN)
  @UseInterceptors(
    productFiles,
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Post()
  async create(
    @User() user: HUser,
    @Body() createProductDto: CreateProductDto,
    @UploadedFiles() files: ProductFiles,
  ) {
    const data = await this.productService.create(
      user,
      createProductDto,
      files,
    );
    return { message: 'Done create product', data };
  }

  // ---------- Get All ----------
  @Get()
  async findAll(@Query() findAllProductsDto: FindAllProductsDto) {
    const data = await this.productService.findAll(findAllProductsDto);
    return { message: 'Done get all products', data };
  }

  // Before Id Route
  @Auth(RoleEnum.ADMIN)
  @Get('admin')
  async findAllAdmin(
    @Query() findAllProductsDto: FindAllProductsDto,
    @User() user: HUser,
  ) {
    const data = await this.productService.findAll(findAllProductsDto, user);
    return { message: 'Done get all products', data };
  }

  @Auth(RoleEnum.ADMIN)
  @Get('admin/:productId')
  async findOneAdmin(
    @Param() { productId }: ProductIdDto,
    @User() user: HUser,
  ) {
    const data = await this.productService.findOne(productId, user);
    return { message: 'Done get product', data };
  }

  @Get(':productId')
  async findOne(@Param() { productId }: ProductIdDto) {
    const data = await this.productService.findOne(productId);
    return { message: 'Done get product', data };
  }

  // ---------- Update ----------
  @Auth(RoleEnum.ADMIN)
  @UseInterceptors(
    productFiles,
    MulterInterceptor({ isRequired: false, validation: fileValidation.image }),
  )
  @Patch(':productId')
  async update(
    @User() user: HUser,
    @Param() { productId }: ProductIdDto,
    @Body() updateProductDto: UpdateProductDto,
    @UploadedFiles() files: ProductFiles,
  ) {
    const data = await this.productService.update(
      user,
      productId,
      updateProductDto,
      files,
    );
    return { message: 'Done update product', data };
  }

  // ---------- Freeze ----------
  @Auth(RoleEnum.ADMIN)
  @Patch(':productId/status')
  async changeStatus(
    @User() user: HUser,
    @Param() { productId }: ProductIdDto,
    @Body() changeProductStatusDto: ChangeProductStatusDto,
  ) {
    const data = await this.productService.changeStatus(
      user,
      productId,
      changeProductStatusDto,
    );
    return { message: 'Done change product status', data };
  }

  // ---------- Delete ----------
  @Auth(RoleEnum.ADMIN)
  @Delete(':productId')
  async remove(@Param() { productId }: ProductIdDto) {
    await this.productService.remove(productId);
    return { message: 'Done delete product' };
  }
}
