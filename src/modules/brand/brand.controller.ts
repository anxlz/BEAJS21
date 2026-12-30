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
import { BrandService } from './brand.service.js';
import { CreateBrandDto } from './dto/create.dto.js';
import {
  BrandIdDto,
  ChangeBrandStatusDto,
  FindAllBrandsDto,
  UpdateBrandDto,
} from './dto/update.dto.js';

@Controller('brand')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  // ---------- Create ----------
  @Auth(RoleEnum.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', localFileUpload()),
    MulterInterceptor({ validation: fileValidation.image }),
  )
  @Post()
  async create(
    @User() user: HUser,
    @Body() createBrandDto: CreateBrandDto,
    @UploadedFile() file: IFile,
  ) {
    const data = await this.brandService.create(user, createBrandDto, file);
    return { message: 'Done create brand', data };
  }

  // ---------- Get All ----------
  @Get()
  async findAll(@Query() findAllBrandsDto: FindAllBrandsDto) {
    const data = await this.brandService.findAll(findAllBrandsDto);
    return { message: 'Done get all brands', data };
  }

  // Before Id Route
  @Auth(RoleEnum.ADMIN)
  @Get('admin')
  async findAllAdmin(
    @Query() findAllBrandsDto: FindAllBrandsDto,
    @User() user: HUser,
  ) {
    const data = await this.brandService.findAll(findAllBrandsDto, user);
    return { message: 'Done get all brands', data };
  }

  @Auth(RoleEnum.ADMIN)
  @Get('admin/:brandId')
  async findOneAdmin(@Param() { brandId }: BrandIdDto, @User() user: HUser) {
    const data = await this.brandService.findOne(brandId, user);
    return { message: 'Done get brand', data };
  }

  @Get(':brandId')
  async findOne(@Param() { brandId }: BrandIdDto) {
    const data = await this.brandService.findOne(brandId);
    return { message: 'Done get brand', data };
  }

  // ---------- Update ----------
  @Auth(RoleEnum.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', localFileUpload()),
    MulterInterceptor({ isRequired: false, validation: fileValidation.image }),
  )
  @Patch(':brandId')
  async update(
    @User() user: HUser,
    @Param() { brandId }: BrandIdDto,
    @Body() updateBrandDto: UpdateBrandDto,
    @UploadedFile() file?: IFile,
  ) {
    const data = await this.brandService.update(
      user,
      brandId,
      updateBrandDto,
      file,
    );
    return { message: 'Done update brand', data };
  }

  // ---------- Freeze ----------
  @Auth(RoleEnum.ADMIN)
  @Patch(':brandId/status')
  async changeStatus(
    @User() user: HUser,
    @Param() { brandId }: BrandIdDto,
    @Body() changeBrandStatusDto: ChangeBrandStatusDto,
  ) {
    const data = await this.brandService.changeStatus(
      user,
      brandId,
      changeBrandStatusDto,
    );
    return { message: 'Done change brand status', data };
  }

  // ---------- Delete ----------
  @Auth(RoleEnum.ADMIN)
  @Delete(':brandId')
  async remove(@Param() { brandId }: BrandIdDto) {
    await this.brandService.remove(brandId);
    return { message: 'Done delete brand' };
  }
}
