import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DeleteStatusEnum } from '../../common/enum/delete.enum.js';
import { fakeRepository, makeDoc } from '../../../test/fake-store.js';
import { CategoryService } from './category.service.js';

vi.mock('../../common/utils/multer/local.multer.js', () => ({
  removeTempFiles: vi.fn(),
}));

describe('CategoryService', () => {
  const admin = { _id: 'admin1' } as never;
  const file = { originalname: 'cat.png' } as never;
  let categories: Record<string, any>[];
  let brands: Record<string, any>[];
  let products: Record<string, any>[];
  let categoryRepository: ReturnType<typeof fakeRepository>;
  let brandRepository: ReturnType<typeof fakeRepository>;
  let productRepository: ReturnType<typeof fakeRepository>;
  let cloud: Record<string, ReturnType<typeof vi.fn>>;
  let service: CategoryService;

  const id = (doc: Record<string, any>) => String(doc._id);
  // Add And Return
  const add = (data: Record<string, any>) => {
    const doc = makeDoc({ image: 'old', assetsId: 'c1', ...data });
    categories.push(doc);
    return doc;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Quiet Warnings
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    categories = [];
    brands = [];
    products = [];
    categoryRepository = fakeRepository(categories);
    brandRepository = fakeRepository(brands);
    productRepository = fakeRepository(products);
    cloud = {
      uploadAsset: vi.fn(({ path }: { path: string }) =>
        Promise.resolve(`${path}/cat.png`),
      ),
      deleteAsset: vi.fn().mockResolvedValue(undefined),
      deleteFolderByPrefix: vi.fn().mockResolvedValue(undefined),
    };
    service = new CategoryService(
      categoryRepository as never,
      brandRepository as never,
      productRepository as never,
      cloud as never,
    );
  });

  describe('create', () => {
    it('creates a root category with brands', async () => {
      const nike = makeDoc({ name: 'Nike' });
      brands.push(nike);
      const category = await service.create(
        admin,
        { name: 'Shoes', brandIds: [id(nike)] },
        file,
      );
      expect(category).toMatchObject({
        name: 'Shoes',
        slug: 'shoes',
        brandIds: [id(nike)],
        createdBy: 'admin1',
      });
      expect(category.parentId).toBeUndefined();
    });

    it('creates a child under an active parent', async () => {
      const parent = add({ name: 'Clothes', slug: 'clothes' });
      const child = await service.create(
        admin,
        { name: 'Shirts', parentId: id(parent) },
        file,
      );
      expect(child.parentId).toBe(id(parent));
    });

    it('rejects a missing or archived parent', async () => {
      const archived = add({
        name: 'Old',
        slug: 'old',
        status: DeleteStatusEnum.ARCHIVE,
      });
      await expect(
        service.create(admin, { name: 'Shirts', parentId: id(archived) }, file),
      ).rejects.toThrow(new NotFoundException('Parent category not found'));
      await expect(
        service.create(admin, { name: 'Shirts', parentId: 'nope' }, file),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects an unknown brand', async () => {
      await expect(
        service.create(admin, { name: 'Shoes', brandIds: ['nope'] }, file),
      ).rejects.toThrow(new NotFoundException('One or more brands not found'));
    });

    it('rejects the same name under the same parent', async () => {
      add({ name: 'Shoes', slug: 'shoes' });
      await expect(
        service.create(admin, { name: 'SHOES' }, file),
      ).rejects.toThrow(new ConflictException('Category already exists'));
      expect(cloud.uploadAsset).not.toHaveBeenCalled();
    });

    it('allows the same name under another parent and numbers the slug', async () => {
      const men = add({ name: 'Men', slug: 'men' });
      const women = add({ name: 'Women', slug: 'women' });
      const first = await service.create(
        admin,
        { name: 'Shoes', parentId: id(men) },
        file,
      );
      const second = await service.create(
        admin,
        { name: 'Shoes', parentId: id(women) },
        file,
      );
      expect([first.slug, second.slug]).toEqual(['shoes', 'shoes-2']);
    });

    it('deletes the uploaded image when saving fails', async () => {
      categoryRepository.createOne.mockRejectedValueOnce(new Error('db down'));
      await expect(
        service.create(admin, { name: 'Shoes' }, file),
      ).rejects.toThrow('db down');
      expect(cloud.deleteAsset).toHaveBeenCalledTimes(1);
    });
  });

  describe('findAll', () => {
    it('filters roots, brand and search text', async () => {
      await service.findAll({
        page: 1,
        limit: 10,
        parentId: null as never,
        brandId: 'b1',
        search: 'a+b',
      });
      const [{ filter }] = categoryRepository.paginate.mock.calls[0];
      expect(filter).toMatchObject({ parentId: null, brandIds: 'b1' });
      expect(filter.$or[0].name.$regex).toBe('a\\+b');
      expect(filter.paranoid).toBeUndefined();
    });

    it('lets an admin see archived categories', async () => {
      await service.findAll({ page: 1, limit: 10, status: 0 }, admin);
      const [{ filter }] = categoryRepository.paginate.mock.calls[0];
      expect(filter).toMatchObject({ paranoid: false, status: 0 });
    });
  });

  describe('findOne', () => {
    it('adds the direct children', async () => {
      const parent = add({ name: 'Clothes', slug: 'clothes' });
      add({ name: 'Shirts', slug: 'shirts', parentId: id(parent) });
      add({ name: 'Other', slug: 'other' });
      const result = await service.findOne(id(parent));
      expect(result.children.map((c: any) => c.name)).toEqual(['Shirts']);
    });

    it('throws when the category is missing', async () => {
      await expect(service.findOne('nope')).rejects.toThrow(
        new NotFoundException('Category not found'),
      );
    });
  });

  describe('update', () => {
    it('needs at least one field', async () => {
      await expect(service.update(admin, 'x', {})).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects its own id as parent', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      await expect(
        service.update(admin, id(shoes), { parentId: id(shoes) }),
      ).rejects.toThrow(
        new BadRequestException('Category cannot be its own parent'),
      );
    });

    it('rejects a parent that is one of its descendants', async () => {
      const a = add({ name: 'A', slug: 'a' });
      const b = add({ name: 'B', slug: 'b', parentId: id(a) });
      const c = add({ name: 'C', slug: 'c', parentId: id(b) });
      await expect(
        service.update(admin, id(a), { parentId: id(c) }),
      ).rejects.toThrow(new BadRequestException('Circular parent reference'));
      expect(a.save).not.toHaveBeenCalled();
    });

    it('moves a category to a new parent', async () => {
      const a = add({ name: 'A', slug: 'a' });
      const b = add({ name: 'B', slug: 'b' });
      await service.update(admin, id(b), { parentId: id(a) });
      expect(b.parentId).toBe(id(a));
      expect(b.save).toHaveBeenCalled();
    });

    it('moves a category to the root with null', async () => {
      const a = add({ name: 'A', slug: 'a' });
      const b = add({ name: 'B', slug: 'b', parentId: id(a) });
      await service.update(admin, id(b), { parentId: null });
      expect(b.parentId).toBeUndefined();
    });

    it('rejects a move where a sibling has the same name', async () => {
      const a = add({ name: 'A', slug: 'a' });
      add({ name: 'Shoes', slug: 'shoes', parentId: id(a) });
      const shoes = add({ name: 'Shoes', slug: 'shoes-2' });
      await expect(
        service.update(admin, id(shoes), { parentId: id(a) }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('renames the category and its slug', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      await service.update(admin, id(shoes), { name: 'Boots' });
      expect(shoes).toMatchObject({ name: 'Boots', slug: 'boots' });
    });

    it('clears the brands with an empty list', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes', brandIds: ['b1'] });
      await service.update(admin, id(shoes), { brandIds: [] });
      expect(shoes.brandIds).toEqual([]);
    });

    it('replaces the image and deletes the old one', async () => {
      const shoes = add({
        name: 'Shoes',
        slug: 'shoes',
        image: 'Categories/c1/old.png',
      });
      await service.update(admin, id(shoes), {}, file);
      expect(shoes.image).toBe('Categories/c1/cat.png');
      expect(cloud.deleteAsset).toHaveBeenCalledWith({
        Key: 'Categories/c1/old.png',
      });
    });

    it('deletes the new image when saving fails', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      shoes.save.mockRejectedValue(new Error('db down'));
      await expect(service.update(admin, id(shoes), {}, file)).rejects.toThrow(
        'db down',
      );
      expect(cloud.deleteAsset).toHaveBeenCalledTimes(1);
      expect(cloud.deleteAsset).toHaveBeenCalledWith({
        Key: 'Categories/c1/cat.png',
      });
    });
  });

  describe('changeStatus', () => {
    const archive = { status: DeleteStatusEnum.ARCHIVE };
    const restore = { status: DeleteStatusEnum.ACTIVE };

    it('rejects the status it already has', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      await expect(
        service.changeStatus(admin, id(shoes), restore),
      ).rejects.toThrow(new BadRequestException('Category is already ACTIVE'));
    });

    it('blocks the archive while products use the category', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      products.push(makeDoc({ categoryId: shoes._id }));
      await expect(
        service.changeStatus(admin, id(shoes), archive),
      ).rejects.toThrow(
        new ConflictException('Category is used by 1 product(s)'),
      );
    });

    it('blocks the archive while active children exist', async () => {
      const parent = add({ name: 'Clothes', slug: 'clothes' });
      add({ name: 'Shirts', slug: 'shirts', parentId: id(parent) });
      await expect(
        service.changeStatus(admin, id(parent), archive),
      ).rejects.toThrow(
        new ConflictException('Category has 1 active child categories'),
      );
    });

    it('archives a free category', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      await service.changeStatus(admin, id(shoes), archive);
      expect(shoes).toMatchObject({ status: 0, updatedBy: 'admin1' });
    });

    it('needs an active parent to restore', async () => {
      const parent = add({
        name: 'Clothes',
        slug: 'clothes',
        status: DeleteStatusEnum.ARCHIVE,
      });
      const child = add({
        name: 'Shirts',
        slug: 'shirts',
        parentId: id(parent),
        status: DeleteStatusEnum.ARCHIVE,
      });
      await expect(
        service.changeStatus(admin, id(child), restore),
      ).rejects.toThrow(new BadRequestException('Parent category is archived'));
    });

    it('restores a root category', async () => {
      const shoes = add({
        name: 'Shoes',
        slug: 'shoes',
        status: DeleteStatusEnum.ARCHIVE,
      });
      await service.changeStatus(admin, id(shoes), restore);
      expect(shoes.status).toBe(DeleteStatusEnum.ACTIVE);
    });
  });

  describe('remove', () => {
    it('needs the category to be archived first', async () => {
      const shoes = add({ name: 'Shoes', slug: 'shoes' });
      await expect(service.remove(id(shoes))).rejects.toThrow(
        new BadRequestException('Archive the category first'),
      );
    });

    it('blocks the delete while products use the category', async () => {
      const shoes = add({
        name: 'Shoes',
        slug: 'shoes',
        status: DeleteStatusEnum.ARCHIVE,
      });
      products.push(
        makeDoc({ categoryId: shoes._id, status: DeleteStatusEnum.ARCHIVE }),
      );
      await expect(service.remove(id(shoes))).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('blocks the delete while child categories exist', async () => {
      const parent = add({
        name: 'Clothes',
        slug: 'clothes',
        status: DeleteStatusEnum.ARCHIVE,
      });
      add({
        name: 'Shirts',
        slug: 'shirts',
        parentId: id(parent),
        status: DeleteStatusEnum.ARCHIVE,
      });
      await expect(service.remove(id(parent))).rejects.toThrow(
        new ConflictException('Category has 1 child categories'),
      );
    });

    it('deletes the category and its bucket folder', async () => {
      const shoes = add({
        name: 'Shoes',
        slug: 'shoes',
        status: DeleteStatusEnum.ARCHIVE,
      });
      await service.remove(id(shoes));
      expect(categories).toHaveLength(0);
      expect(cloud.deleteFolderByPrefix).toHaveBeenCalledWith({
        prefix: 'Categories/c1/',
      });
    });
  });
});
