import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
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
import type { HProduct } from '../../model/product.model.js';
import type { HUser } from '../../model/user.model.js';
import type { CreateProductDto } from './dto/create.dto.js';
import type {
  ChangeProductStatusDto,
  FindAllProductsDto,
  UpdateProductDto,
} from './dto/update.dto.js';

export interface ProductFiles {
  image?: IFile[];
  gallery?: IFile[];
}

// Populate Helpers
const people = [
  { path: 'createdBy', select: 'firstName lastName email' },
  { path: 'updatedBy', select: 'firstName lastName email' },
];
const relations = [
  { path: 'brandId', select: 'name slug image' },
  { path: 'categoryId', select: 'name slug image' },
];

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  constructor(
    private readonly productRepository: ProductRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly brandRepository: BrandRepository,
    private readonly cloudService: CloudService,
  ) {}

  // ---------- Create ----------
  async create(
    user: HUser,
    {
      name,
      description,
      stock,
      originalPrice,
      salePrice,
      discountPercent,
      categoryId,
      brandId,
    }: CreateProductDto,
    files: ProductFiles,
  ): Promise<HProduct> {
    const allFiles = this.allFiles(files);
    try {
      const [image] = files.image ?? [];
      if (!image) {
        throw new BadRequestException('Product image is required');
      }
      const base = slugify(name);
      if (!base) {
        throw new BadRequestException('Name must contain letters or numbers');
      }
      await this.checkRelations(categoryId, brandId);
      const slug = await this.freeSlug(base);

      // Upload Files
      const assetsId = randomUUID();
      const path = `Products/${assetsId}`;
      const imageKey = await this.cloudService.uploadAsset({
        path,
        file: image,
      });
      const galleryKeys = files.gallery?.length
        ? await this.cloudService.uploadAssets({ path, files: files.gallery })
        : [];

      try {
        return await this.productRepository.createOne({
          data: {
            name,
            description,
            slug,
            assetsId,
            image: imageKey,
            gallery: galleryKeys,
            stock: stock ?? 0,
            originalPrice,
            salePrice,
            discountPercent: discountPercent ?? 0,
            finalPrice: this.calcPrice(salePrice, discountPercent ?? 0),
            categoryId,
            brandId,
            createdBy: user._id,
          },
        });
      } catch (error) {
        // Undo Uploads
        await this.cleanBucket(() =>
          this.cloudService.deleteAssets({
            Keys: [imageKey, ...galleryKeys].map((Key) => ({ Key })),
          }),
        );
        throw error;
      }
    } finally {
      await removeTempFiles(allFiles);
    }
  }

  // ---------- Read ----------
  async findAll(
    { page, limit, search, brandId, categoryId, status }: FindAllProductsDto,
    user?: HUser,
  ): Promise<IPaginate<HProduct>> {
    const filter: Record<string, unknown> = {};

    // Admin Sees Archived
    if (user) {
      filter.paranoid = false;
      if (status !== undefined) {
        filter.status = status;
      }
    }
    if (brandId) {
      filter.brandId = brandId;
    }
    if (categoryId) {
      filter.categoryId = categoryId;
    }
    if (search) {
      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: regex }, { slug: regex }];
    }

    return await this.productRepository.paginate({
      filter,
      page,
      limit,
      projection: user ? undefined : '-createdBy -updatedBy -notifyUsers',
      options: {
        sort: { createdAt: -1 },
        populate: user ? [...relations, ...people] : relations,
      },
    });
  }

  async findOne(productId: string, user?: HUser): Promise<HProduct> {
    const product = await this.productRepository.findOne({
      filter: { _id: productId, ...(user ? { paranoid: false } : {}) },
      projection: user ? undefined : '-createdBy -updatedBy -notifyUsers',
      options: { populate: user ? [...relations, ...people] : relations },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  // ---------- Update ----------
  async update(
    user: HUser,
    productId: string,
    dto: UpdateProductDto,
    files: ProductFiles = {},
  ): Promise<HProduct> {
    const allFiles = this.allFiles(files);
    try {
      const hasFiles = allFiles.length > 0;
      if (!hasFiles && Object.values(dto).every((v) => v === undefined)) {
        throw new BadRequestException(
          'At least one field must be provided for update.',
        );
      }
      const product = await this.getProduct(productId);
      const oldKeys: string[] = [];

      // Same As Create
      const originalPrice = dto.originalPrice ?? product.originalPrice;
      const salePrice = dto.salePrice ?? product.salePrice;
      if (salePrice < originalPrice) {
        throw new BadRequestException(
          'salePrice must be greater than or equal to originalPrice',
        );
      }
      const discountPercent = dto.discountPercent ?? product.discountPercent;

      if (dto.categoryId || dto.brandId) {
        await this.checkRelations(dto.categoryId, dto.brandId);
      }

      if (dto.name !== undefined && dto.name !== product.name) {
        const base = slugify(dto.name);
        if (!base) {
          throw new BadRequestException('Name must contain letters or numbers');
        }
        product.name = dto.name;
        // Same Slug Stays
        if (base !== product.slug) {
          product.slug = await this.freeSlug(base, product._id);
        }
      }

      // Skip Missing Fields
      const { description, stock, categoryId, brandId } = dto;
      product.set({
        ...Object.fromEntries(
          Object.entries({ description, stock, categoryId, brandId }).filter(
            ([, value]) => value !== undefined,
          ),
        ),
        originalPrice,
        salePrice,
        discountPercent,
        finalPrice: this.calcPrice(salePrice, discountPercent),
      });

      // Replace Files
      const path = `Products/${product.assetsId}`;
      const uploaded: string[] = [];
      try {
        const [image] = files.image ?? [];
        if (image) {
          oldKeys.push(product.image);
          product.image = await this.cloudService.uploadAsset({
            path,
            file: image,
          });
          uploaded.push(product.image);
        }
        if (files.gallery?.length) {
          oldKeys.push(...product.gallery);
          product.gallery = await this.cloudService.uploadAssets({
            path,
            files: files.gallery,
          });
          uploaded.push(...product.gallery);
        }

        product.updatedBy = user._id;
        await product.save();
      } catch (error) {
        // Undo Uploads
        if (uploaded.length) {
          await this.cleanBucket(() =>
            this.cloudService.deleteAssets({
              Keys: uploaded.map((Key) => ({ Key })),
            }),
          );
        }
        throw error;
      }

      // Delete Old Files
      if (oldKeys.length) {
        await this.cleanBucket(() =>
          this.cloudService.deleteAssets({
            Keys: oldKeys.map((Key) => ({ Key })),
          }),
        );
      }
      return product;
    } finally {
      await removeTempFiles(allFiles);
    }
  }

  // ---------- Freeze ----------
  async changeStatus(
    user: HUser,
    productId: string,
    { status }: ChangeProductStatusDto,
  ): Promise<HProduct> {
    const product = await this.getProduct(productId);

    if (product.status === status) {
      throw new BadRequestException(
        `Product is already ${DeleteStatusEnum[status]}`,
      );
    }

    product.status = status;
    product.updatedBy = user._id;
    await product.save();
    return product;
  }

  // ---------- Delete ----------
  async remove(productId: string): Promise<void> {
    const product = await this.getProduct(productId);

    if (product.status !== DeleteStatusEnum.ARCHIVE) {
      throw new BadRequestException('Archive the product first');
    }

    // Hook Deletes Archived
    await this.productRepository.deleteOne({ filter: { _id: product._id } });
    await this.cleanBucket(() =>
      this.cloudService.deleteFolderByPrefix({
        prefix: `Products/${product.assetsId}/`,
      }),
    );
  }

  // ---------- Helpers ----------
  // Price After Discount
  private calcPrice(salePrice: number, discountPercent: number): number {
    return Number((salePrice - (salePrice * discountPercent) / 100).toFixed(2));
  }

  // Archived Included
  private async getProduct(productId: string): Promise<HProduct> {
    const product = await this.productRepository.findOne({
      filter: { _id: productId, paranoid: false },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  // Active Ones Only
  private async checkRelations(
    categoryId?: string,
    brandId?: string,
  ): Promise<void> {
    if (categoryId) {
      const category = await this.categoryRepository.findOne({
        filter: { _id: categoryId },
        projection: '_id',
      });
      if (!category) {
        throw new NotFoundException('Category not found');
      }
    }
    if (brandId) {
      const brand = await this.brandRepository.findOne({
        filter: { _id: brandId },
        projection: '_id',
      });
      if (!brand) {
        throw new NotFoundException('Brand not found');
      }
    }
  }

  private async freeSlug(base: string, exceptId?: unknown): Promise<string> {
    return await uniqueSlug(base, async (slug) => {
      const same = await this.productRepository.findOne({
        filter: {
          slug,
          ...(exceptId ? { _id: { $ne: exceptId } } : {}),
          paranoid: false,
        } as never,
        projection: '_id',
      });
      return !!same;
    });
  }

  private allFiles(files: ProductFiles): IFile[] {
    return [...(files.image ?? []), ...(files.gallery ?? [])];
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
