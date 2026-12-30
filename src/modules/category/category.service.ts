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
import {
  escapeRegex,
  idText,
  slugify,
  uniqueSlug,
} from '../../common/utils/text.js';
import type { HCategory } from '../../model/category.model.js';
import type { HUser } from '../../model/user.model.js';
import type { CreateCategoryDto } from './dto/create.dto.js';
import type {
  ChangeCategoryStatusDto,
  FindAllCategoriesDto,
  UpdateCategoryDto,
} from './dto/update.dto.js';

// Populate Helpers
const people = [
  { path: 'createdBy', select: 'firstName lastName email' },
  { path: 'updatedBy', select: 'firstName lastName email' },
];
const relations = (admin: boolean) => [
  {
    path: 'parentId',
    select: 'name slug',
    // Archived Parent Too
    ...(admin ? { match: { paranoid: false } } : {}),
  },
  { path: 'brandIds', select: 'name slug image' },
];

@Injectable()
export class CategoryService {
  private readonly logger = new Logger(CategoryService.name);

  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly brandRepository: BrandRepository,
    private readonly productRepository: ProductRepository,
    private readonly cloudService: CloudService,
  ) {}

  // ---------- Create ----------
  async create(
    user: HUser,
    { name, parentId, brandIds }: CreateCategoryDto,
    file: IFile,
  ): Promise<HCategory> {
    try {
      const base = slugify(name);
      if (!base) {
        throw new BadRequestException('Name must contain letters or numbers');
      }
      if (parentId) {
        await this.checkParent(parentId);
      }
      await this.checkBrands(brandIds);
      await this.checkName(name, parentId ?? null);
      const slug = await this.freeSlug(base);

      // Upload Image
      const assetsId = randomUUID();
      const image = await this.cloudService.uploadAsset({
        path: `Categories/${assetsId}`,
        file,
      });

      try {
        return await this.categoryRepository.createOne({
          data: {
            name,
            slug,
            assetsId,
            image,
            ...(parentId ? { parentId } : {}),
            brandIds: brandIds ?? [],
            createdBy: user._id,
          },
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
    { page, limit, search, status, parentId, brandId }: FindAllCategoriesDto,
    user?: HUser,
  ): Promise<IPaginate<HCategory>> {
    const filter: Record<string, unknown> = {};

    // Admin Sees Archived
    if (user) {
      filter.paranoid = false;
      if (status !== undefined) {
        filter.status = status;
      }
    }
    // Null Means Roots
    if (parentId !== undefined) {
      filter.parentId = parentId;
    }
    if (brandId) {
      filter.brandIds = brandId;
    }
    if (search) {
      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: regex }, { slug: regex }];
    }

    return await this.categoryRepository.paginate({
      filter,
      page,
      limit,
      projection: user ? undefined : '-createdBy -updatedBy',
      options: {
        sort: { createdAt: -1 },
        populate: user ? [...relations(true), ...people] : relations(false),
      },
    });
  }

  async findOne(categoryId: string, user?: HUser) {
    const category = await this.categoryRepository.findOne({
      filter: { _id: categoryId, ...(user ? { paranoid: false } : {}) },
      projection: user ? undefined : '-createdBy -updatedBy',
      options: {
        populate: user ? [...relations(true), ...people] : relations(false),
      },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    // Direct Children
    const children = await this.categoryRepository.find({
      filter: { parentId: category._id, ...(user ? { paranoid: false } : {}) },
      projection: 'name slug image status',
      options: { sort: { name: 1 } },
    });
    return { ...category.toJSON(), children };
  }

  // ---------- Update ----------
  async update(
    user: HUser,
    categoryId: string,
    { name, parentId, brandIds }: UpdateCategoryDto,
    file?: IFile,
  ): Promise<HCategory> {
    try {
      if (
        name === undefined &&
        parentId === undefined &&
        brandIds === undefined &&
        !file
      ) {
        throw new BadRequestException(
          'At least one field must be provided for update.',
        );
      }
      const category = await this.getCategory(categoryId);
      const oldImage = category.image;

      // Target Parent
      const newParent =
        parentId === undefined
          ? (category.parentId as Types.ObjectId | undefined)
          : parentId;
      if (parentId) {
        await this.checkParent(parentId, category._id);
      }
      if (brandIds) {
        await this.checkBrands(brandIds);
      }

      // Name Or Parent
      const newName = name ?? category.name;
      const nameChanged = newName.toLowerCase() !== category.name.toLowerCase();
      const parentChanged =
        (newParent ? idText(newParent) : null) !==
        (category.parentId ? idText(category.parentId) : null);
      if (nameChanged || parentChanged) {
        await this.checkName(newName, newParent ?? null, category._id);
      }

      if (name !== undefined && name !== category.name) {
        const base = slugify(name);
        if (!base) {
          throw new BadRequestException('Name must contain letters or numbers');
        }
        category.name = name;
        // Same Slug Stays
        if (base !== category.slug) {
          category.slug = await this.freeSlug(base, category._id);
        }
      }
      if (parentId !== undefined) {
        category.parentId = (parentId ?? undefined) as never;
      }
      if (brandIds) {
        category.brandIds = brandIds as never;
      }
      if (file) {
        category.image = await this.cloudService.uploadAsset({
          path: `Categories/${category.assetsId}`,
          file,
        });
      }

      category.updatedBy = user._id;
      try {
        await category.save();
      } catch (error) {
        if (file) {
          // Undo Upload
          await this.cleanBucket(() =>
            this.cloudService.deleteAsset({ Key: category.image }),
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
      return category;
    } finally {
      if (file) {
        await removeTempFiles([file]);
      }
    }
  }

  // ---------- Freeze ----------
  async changeStatus(
    user: HUser,
    categoryId: string,
    { status }: ChangeCategoryStatusDto,
  ): Promise<HCategory> {
    const category = await this.getCategory(categoryId);

    if (category.status === status) {
      throw new BadRequestException(
        `Category is already ${DeleteStatusEnum[status]}`,
      );
    }

    if (status === DeleteStatusEnum.ARCHIVE) {
      await this.checkNoProducts(category._id);
      // Hook Hides Archived
      const children = await this.categoryRepository.countDocuments({
        filter: { parentId: category._id },
      });
      if (children) {
        throw new ConflictException(
          `Category has ${children} active child categories`,
        );
      }
    } else if (category.parentId) {
      // Restore Needs Parent
      const parent = await this.categoryRepository.findOne({
        filter: { _id: category.parentId as Types.ObjectId },
      });
      if (!parent) {
        throw new BadRequestException('Parent category is archived');
      }
    }

    category.status = status;
    category.updatedBy = user._id;
    await category.save();
    return category;
  }

  // ---------- Delete ----------
  async remove(categoryId: string): Promise<void> {
    const category = await this.getCategory(categoryId);

    if (category.status !== DeleteStatusEnum.ARCHIVE) {
      throw new BadRequestException('Archive the category first');
    }
    await this.checkNoProducts(category._id);
    const children = await this.categoryRepository.countDocuments({
      filter: { parentId: category._id, paranoid: false },
    });
    if (children) {
      throw new ConflictException(`Category has ${children} child categories`);
    }

    // Hook Deletes Archived
    await this.categoryRepository.deleteOne({ filter: { _id: category._id } });
    await this.cleanBucket(() =>
      this.cloudService.deleteFolderByPrefix({
        prefix: `Categories/${category.assetsId}/`,
      }),
    );
  }

  // ---------- Helpers ----------
  // Archived Included
  private async getCategory(categoryId: string): Promise<HCategory> {
    const category = await this.categoryRepository.findOne({
      filter: { _id: categoryId, paranoid: false },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  // Check Parent
  private async checkParent(
    parentId: string,
    categoryId?: Types.ObjectId,
  ): Promise<void> {
    if (categoryId && String(categoryId) === parentId) {
      throw new BadRequestException('Category cannot be its own parent');
    }
    const parent = await this.categoryRepository.findOne({
      filter: { _id: parentId },
    });
    if (!parent) {
      throw new NotFoundException('Parent category not found');
    }

    // Walk Up
    const seen = new Set<string>();
    let current: HCategory | null = parent;
    while (current) {
      const id = String(current._id);
      if (categoryId && id === String(categoryId)) {
        throw new BadRequestException('Circular parent reference');
      }
      if (seen.has(id)) {
        break;
      }
      seen.add(id);
      current = current.parentId
        ? await this.categoryRepository.findOne({
            filter: {
              _id: current.parentId as Types.ObjectId,
              paranoid: false,
            },
          })
        : null;
    }
  }

  private async checkBrands(brandIds?: string[]): Promise<void> {
    if (!brandIds?.length) {
      return;
    }
    // Hook Hides Archived
    const found = await this.brandRepository.find({
      filter: { _id: { $in: brandIds } },
      projection: '_id',
    });
    if (found.length !== new Set(brandIds).size) {
      throw new NotFoundException('One or more brands not found');
    }
  }

  // Same Parent Only
  private async checkName(
    name: string,
    parentId: string | Types.ObjectId | null,
    exceptId?: Types.ObjectId,
  ): Promise<void> {
    const same = await this.categoryRepository.findOne({
      filter: {
        name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
        parentId: parentId as never,
        ...(exceptId ? { _id: { $ne: exceptId } } : {}),
        paranoid: false,
      },
    });
    if (same) {
      throw new ConflictException('Category already exists');
    }
  }

  private async freeSlug(base: string, exceptId?: Types.ObjectId) {
    return await uniqueSlug(base, async (slug) => {
      const same = await this.categoryRepository.findOne({
        filter: {
          slug,
          ...(exceptId ? { _id: { $ne: exceptId } } : {}),
          paranoid: false,
        },
      });
      return !!same;
    });
  }

  private async checkNoProducts(categoryId: Types.ObjectId): Promise<void> {
    const count = await this.productRepository.countDocuments({
      filter: { categoryId, paranoid: false },
    });
    if (count) {
      throw new ConflictException(`Category is used by ${count} product(s)`);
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
