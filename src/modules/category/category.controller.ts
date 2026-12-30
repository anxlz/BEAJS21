import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Auth } from '../../common/decorator/auth.decorator.js';
import { User } from '../../common/decorator/user.decorator.js';
import { RoleEnum } from '../../common/enum/user.enum.js';
import { MulterInterceptor } from '../../common/interceptor/multer.interceptor.js';
import type { IFile } from '../../common/type/multer.types.js';
import {
  fileValidation,
  localFileUpload,
} from '../../common/utils/multer/local.multer.js';
import type { HUser } from '../../model/user.model.js';
import { CategoryService } from './category.service.js';
import { CreateCategoryDto } from './dto/create.dto.js';
import {
  CategoryIdDto,
  ChangeCategoryStatusDto,
  FindAllCategoriesDto,
  UpdateCategoryDto,
} from './dto/update.dto.js';

@Controller('category')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  // ---------- Create ----------
  @Auth(RoleEnum.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', localFileUpload()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Post()
  async create(
    @User() user: HUser,
    @Body() createCategoryDto: CreateCategoryDto,
    @UploadedFile() file: IFile,
  ) {
    const data = await this.categoryService.create(
      user,
      createCategoryDto,
      file,
    );
    return { message: 'Done create category', data };
  }

  // ---------- Get All ----------
  @Get()
  async findAll(@Query() findAllCategoriesDto: FindAllCategoriesDto) {
    const data = await this.categoryService.findAll(findAllCategoriesDto);
    return { message: 'Done get all categories', data };
  }

  // Before Id Route
  @Auth(RoleEnum.ADMIN)
  @Get('admin')
  async findAllAdmin(
    @Query() findAllCategoriesDto: FindAllCategoriesDto,
    @User() user: HUser,
  ) {
    const data = await this.categoryService.findAll(findAllCategoriesDto, user);
    return { message: 'Done get all categories', data };
  }

  @Auth(RoleEnum.ADMIN)
  @Get('admin/:categoryId')
  async findOneAdmin(
    @Param() { categoryId }: CategoryIdDto,
    @User() user: HUser,
  ) {
    const data = await this.categoryService.findOne(categoryId, user);
    return { message: 'Done get category', data };
  }

  @Get(':categoryId')
  async findOne(@Param() { categoryId }: CategoryIdDto) {
    const data = await this.categoryService.findOne(categoryId);
    return { message: 'Done get category', data };
  }

  // ---------- Update ----------
  @Auth(RoleEnum.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', localFileUpload()),
    MulterInterceptor({ isRequired: false, validation: fileValidation.image }),
  )
  @Patch(':categoryId')
  async update(
    @User() user: HUser,
    @Param() { categoryId }: CategoryIdDto,
    @Body() updateCategoryDto: UpdateCategoryDto,
    @UploadedFile() file?: IFile,
  ) {
    const data = await this.categoryService.update(
      user,
      categoryId,
      updateCategoryDto,
      file,
    );
    return { message: 'Done update category', data };
  }

  // ---------- Freeze ----------
  @Auth(RoleEnum.ADMIN)
  @Patch(':categoryId/status')
  async changeStatus(
    @User() user: HUser,
    @Param() { categoryId }: CategoryIdDto,
    @Body() changeCategoryStatusDto: ChangeCategoryStatusDto,
  ) {
    const data = await this.categoryService.changeStatus(
      user,
      categoryId,
      changeCategoryStatusDto,
    );
    return { message: 'Done change category status', data };
  }

  // ---------- Delete ----------
  @Auth(RoleEnum.ADMIN)
  @Delete(':categoryId')
  async remove(@Param() { categoryId }: CategoryIdDto) {
    await this.categoryService.remove(categoryId);
    return { message: 'Done delete category' };
  }
}
