import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { DeleteStatusEnum } from '../../common/enum/delete.enum.js';
import type { IPaginate } from '../../common/interface/paginate.interface.js';
import { BrandRepository } from '../../common/repository/brand.repository.js';
import { CategoryRepository } from '../../common/repository/category.repository.js';
import { ProductRepository } from '../../common/repository/product.repository.js';
import { CloudService } from '../../common/service/cloud.service.js';
import type { IFile } from '../../common/type/multer.types.js';
import { removeTempFiles } from '../../common/utils/multer/local.multer.js';
import { escapeRegex, slugify, uniqueSlug } from '../../common/utils/text.js';
import type { HBrand } from '../../model/brand.model.js';
import type { HUser } from '../../model/user.model.js';
import type { CreateBrandDto } from './dto/create.dto.js';
import type {
  ChangeBrandStatusDto,
  FindAllBrandsDto,
  UpdateBrandDto,
} from './dto/update.dto.js';

// Who Created It
const creator = { path: 'createdBy', select: 'firstName lastName email' };
const updater = { path: 'updatedBy', select: 'firstName lastName email' };

@Injectable()
export class BrandService {
  private readonly logger = new Logger(BrandService.name);

  constructor(
    private readonly brandRepository: BrandRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly productRepository: ProductRepository,
    private readonly cloudService: CloudService,
  ) {}

  // ---------- Create ----------
  async create(
    user: HUser,
    { name }: CreateBrandDto,
    file: IFile,
  ): Promise<HBrand> {
    try {
      const base = slugify(name);
      if (!base) {
        throw new BadRequestException('Name must contain letters or numbers');
      }
      await this.checkName(name);
      const slug = await this.freeSlug(base);

      // Upload Image
      const assetsId = randomUUID();
      const image = await this.cloudService.uploadAsset({
        path: `Brands/${assetsId}`,
        file,
      });

      try {
        return await this.brandRepository.createOne({
          data: { name, slug, assetsId, image, createdBy: user._id },
        });
      } catch (error) {
        // Undo Upload
        await this.cleanBucket(() =>
          this.cloudService.deleteAsset({ Key: image }),
        );
        throw error;
      }
    } finally {
      await removeTempFiles([file]);
    }
  }

  // ---------- Read ----------
  async findAll(
    { page, limit, search, status }: FindAllBrandsDto,
    user?: HUser,
  ): Promise<IPaginate<HBrand>> {
    const filter: Record<string, unknown> = {};

    // Admin Sees Archived
    if (user) {
      filter.paranoid = false;
      if (status !== undefined) {
        filter.status = status;
      }
    }

    if (search) {
      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: regex }, { slug: regex }];
    }

    return await this.brandRepository.paginate({
      filter,
      page,
      limit,
      projection: user ? undefined : '-createdBy -updatedBy',
      options: {
        sort: { createdAt: -1 },
        populate: user ? [creator, updater] : [],
      },
    });
  }

  async findOne(brandId: string, user?: HUser): Promise<HBrand> {
    const brand = await this.brandRepository.findOne({
      filter: { _id: brandId, ...(user ? { paranoid: false } : {}) },
      projection: user ? undefined : '-createdBy -updatedBy',
      options: { populate: user ? [creator, updater] : [] },
    });
    if (!brand) {
      throw new NotFoundException('Brand not found');
    }
    return brand;
  }

  // ---------- Update ----------
  async update(
    user: HUser,
    brandId: string,
    { name }: UpdateBrandDto,
    file?: IFile,
  ): Promise<HBrand> {
    try {
      if (!name && !file) {
        throw new BadRequestException(
          'At least one field must be provided for update.',
        );
      }
      const brand = await this.getBrand(brandId);
      const oldImage = brand.image;

      if (name && name !== brand.name) {
        const base = slugify(name);
        if (!base) {
          throw new BadRequestException('Name must contain letters or numbers');
        }
        await this.checkName(name, brand._id);
        brand.name = name;
        // Same Slug Stays
        if (base !== brand.slug) {
          brand.slug = await this.freeSlug(base, brand._id);
        }
      }

      if (file) {
        brand.image = await this.cloudService.uploadAsset({
          path: `Brands/${brand.assetsId}`,
          file,
        });
      }

      brand.updatedBy = user._id;
      try {
        await brand.save();
      } catch (error) {
        if (file) {
          // Undo Upload
          await this.cleanBucket(() =>
            this.cloudService.deleteAsset({ Key: brand.image }),
          );
        }
        throw error;
      }

      // Delete Old Image
      if (file) {
        await this.cleanBucket(() =>
          this.cloudService.deleteAsset({ Key: oldImage }),
        );
      }
      return brand;
    } finally {
      if (file) {
        await removeTempFiles([file]);
      }
    }
  }

  // ---------- Freeze ----------
  async changeStatus(
    user: HUser,
    brandId: string,
    { status }: ChangeBrandStatusDto,
  ): Promise<HBrand> {
    const brand = await this.getBrand(brandId);

    if (brand.status === status) {
      throw new BadRequestException(
        `Brand is already ${DeleteStatusEnum[status]}`,
      );
    }
    if (status === DeleteStatusEnum.ARCHIVE) {
      await this.checkNoProducts(brand._id);
    }

    brand.status = status;
    brand.updatedBy = user._id;
    await brand.save();
    return brand;
  }

  // ---------- Delete ----------
  async remove(brandId: string): Promise<void> {
    const brand = await this.getBrand(brandId);

    if (brand.status !== DeleteStatusEnum.ARCHIVE) {
      throw new BadRequestException('Archive the brand first');
    }
    await this.checkNoProducts(brand._id);

    // Hook Deletes Archived
    await this.brandRepository.deleteOne({ filter: { _id: brand._id } });

    // Clean Categories
    await this.categoryRepository.updateMany({
      filter: { brandIds: brand._id, paranoid: false },
      update: { $pull: { brandIds: brand._id } },
    });
    await this.cleanBucket(() =>
      this.cloudService.deleteFolderByPrefix({
        prefix: `Brands/${brand.assetsId}/`,
      }),
    );
  }

  // ---------- Helpers ----------
  // Archived Included
  private async getBrand(brandId: string): Promise<HBrand> {
    const brand = await this.brandRepository.findOne({
      filter: { _id: brandId, paranoid: false },
    });
    if (!brand) {
      throw new NotFoundException('Brand not found');
    }
    return brand;
  }

  // Case Insensitive Name
  private async checkName(
    name: string,
    exceptId?: Types.ObjectId,
  ): Promise<void> {
    const same = await this.brandRepository.findOne({
      filter: {
        name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
        ...(exceptId ? { _id: { $ne: exceptId } } : {}),
        paranoid: false,
      },
    });
    if (same) {
      throw new ConflictException('Brand already exists');
    }
  }

  private async freeSlug(
    base: string,
    exceptId?: Types.ObjectId,
  ): Promise<string> {
    return await uniqueSlug(base, async (slug) => {
      const same = await this.brandRepository.findOne({
        filter: {
          slug,
          ...(exceptId ? { _id: { $ne: exceptId } } : {}),
          paranoid: false,
        },
      });
      return !!same;
    });
  }

  private async checkNoProducts(brandId: Types.ObjectId): Promise<void> {
    const count = await this.productRepository.countDocuments({
      filter: { brandId, paranoid: false },
    });
    if (count) {
      throw new ConflictException(`Brand is used by ${count} product(s)`);
    }
  }

  // Log Bucket Errors
  private async cleanBucket(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.warn(`Bucket cleanup failed: ${String(error)}`);
    }
  }
}
