import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { DeleteStatusEnum } from '../../common/enum/delete.enum.js';
import { fakeRepository, makeDoc } from '../../../test/fake-store.js';
import { ProductService } from './product.service.js';

vi.mock('../../common/utils/multer/local.multer.js', () => ({
  removeTempFiles: vi.fn(),
}));

describe('ProductService', () => {
  const admin = { _id: 'admin1' } as never;
  const png = (name: string) => ({ originalname: name }) as never;
  let products: Record<string, any>[];
  let categories: Record<string, any>[];
  let brands: Record<string, any>[];
  let productRepository: ReturnType<typeof fakeRepository>;
  let cloud: Record<string, ReturnType<typeof vi.fn>>;
  let service: ProductService;
  let category: Record<string, any>;
  let brand: Record<string, any>;

  const id = (doc: Record<string, any>) => String(doc._id);
  const body = () => ({
    name: 'Phone X',
    description: 'A phone',
    stock: 5,
    originalPrice: 100,
    salePrice: 120,
    discountPercent: 10,
    categoryId: id(category),
    brandId: id(brand),
  });
  // Add And Return
  const add = (data: Record<string, any> = {}) => {
    const doc = makeDoc({
      name: 'Phone X',
      slug: 'phone-x',
      assetsId: 'p1',
      image: 'Products/p1/main.png',
      gallery: ['Products/p1/g1.png'],
      stock: 5,
      originalPrice: 100,
      salePrice: 120,
      discountPercent: 10,
      finalPrice: 108,
      ...data,
    });
    products.push(doc);
    return doc;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Quiet Warnings
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    products = [];
    categories = [];
    brands = [];
    category = makeDoc({ name: 'Phones' });
    brand = makeDoc({ name: 'Nike' });
    categories.push(category);
    brands.push(brand);
    productRepository = fakeRepository(products);
    cloud = {
      uploadAsset: vi.fn(({ path, file }: any) =>
        Promise.resolve(`${path}/${file.originalname}`),
      ),
      uploadAssets: vi.fn(({ path, files }: any) =>
        Promise.resolve(files.map((f: any) => `${path}/${f.originalname}`)),
      ),
      deleteAssets: vi.fn().mockResolvedValue(undefined),
      deleteFolderByPrefix: vi.fn().mockResolvedValue(undefined),
    };
    service = new ProductService(
      productRepository as never,
      fakeRepository(categories) as never,
      fakeRepository(brands) as never,
      cloud as never,
    );
  });

  describe('create', () => {
    it('saves the product with the final price', async () => {
      const product = await service.create(admin, body(), {
        image: [png('main.png')],
        gallery: [png('g1.png'), png('g2.png')],
      });
      expect(product).toMatchObject({
        name: 'Phone X',
        slug: 'phone-x',
        stock: 5,
        finalPrice: 108,
        createdBy: 'admin1',
      });
      expect(product.gallery).toHaveLength(2);
      expect(product.image).toBe(`Products/${product.assetsId}/main.png`);
    });

    it('rounds the final price to two decimals', async () => {
      const product = await service.create(
        admin,
        { ...body(), salePrice: 99.99, originalPrice: 50, discountPercent: 33 },
        { image: [png('main.png')] },
      );
      expect(product.finalPrice).toBe(66.99);
    });

    it('uses zero stock and zero discount when missing', async () => {
      const { stock: _stock, discountPercent: _discount, ...rest } = body();
      const product = await service.create(admin, rest as never, {
        image: [png('main.png')],
      });
      expect(product).toMatchObject({
        stock: 0,
        discountPercent: 0,
        finalPrice: 120,
      });
    });

    it('needs a main image', async () => {
      await expect(service.create(admin, body(), {})).rejects.toThrow(
        new BadRequestException('Product image is required'),
      );
    });

    it('rejects a missing category or brand', async () => {
      await expect(
        service.create(
          admin,
          { ...body(), categoryId: 'nope' },
          { image: [png('main.png')] },
        ),
      ).rejects.toThrow(new NotFoundException('Category not found'));
      await expect(
        service.create(
          admin,
          { ...body(), brandId: 'nope' },
          { image: [png('main.png')] },
        ),
      ).rejects.toThrow(new NotFoundException('Brand not found'));
      expect(cloud.uploadAsset).not.toHaveBeenCalled();
    });

    it('rejects an archived category', async () => {
      category.status = DeleteStatusEnum.ARCHIVE;
      await expect(
        service.create(admin, body(), { image: [png('main.png')] }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('numbers the slug for the same name', async () => {
      add();
      const product = await service.create(admin, body(), {
        image: [png('main.png')],
      });
      expect(product.slug).toBe('phone-x-2');
    });

    it('deletes the uploaded files when saving fails', async () => {
      productRepository.createOne.mockRejectedValueOnce(new Error('db down'));
      await expect(
        service.create(admin, body(), {
          image: [png('main.png')],
          gallery: [png('g1.png')],
        }),
      ).rejects.toThrow('db down');
      expect(cloud.deleteAssets.mock.calls[0][0].Keys).toHaveLength(2);
    });
  });

  describe('findAll', () => {
    it('hides staff fields from the public and filters', async () => {
      await service.findAll({
        page: 1,
        limit: 10,
        brandId: 'b1',
        categoryId: 'c1',
        search: 'x.y',
      });
      const [{ filter, projection }] = productRepository.paginate.mock.calls[0];
      expect(projection).toBe('-createdBy -updatedBy -notifyUsers');
      expect(filter).toMatchObject({ brandId: 'b1', categoryId: 'c1' });
      expect(filter.$or[0].name.$regex).toBe('x\\.y');
      expect(filter.paranoid).toBeUndefined();
    });

    it('lets an admin see archived products', async () => {
      await service.findAll({ page: 1, limit: 10, status: 0 }, admin);
      const [{ filter, projection }] = productRepository.paginate.mock.calls[0];
      expect(filter).toMatchObject({ paranoid: false, status: 0 });
      expect(projection).toBeUndefined();
    });
  });

  describe('findOne', () => {
    it('hides archived products from the public only', async () => {
      const product = add({ status: DeleteStatusEnum.ARCHIVE });
      await expect(service.findOne(id(product))).rejects.toThrow(
        new NotFoundException('Product not found'),
      );
      expect(await service.findOne(id(product), admin)).toBe(product);
    });
  });

  describe('update', () => {
    it('needs at least one field', async () => {
      await expect(service.update(admin, 'x', {})).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('changes only the sent fields and the final price', async () => {
      const product = add();
      await service.update(admin, id(product), { discountPercent: 50 });
      expect(product).toMatchObject({
        stock: 5,
        originalPrice: 100,
        salePrice: 120,
        discountPercent: 50,
        finalPrice: 60,
        updatedBy: 'admin1',
      });
      expect(product.save).toHaveBeenCalled();
    });

    it('checks the sale price against the saved original price', async () => {
      const product = add();
      await expect(
        service.update(admin, id(product), { salePrice: 90 }),
      ).rejects.toThrow(
        new BadRequestException(
          'salePrice must be greater than or equal to originalPrice',
        ),
      );
      await expect(
        service.update(admin, id(product), { originalPrice: 130 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(product.save).not.toHaveBeenCalled();
    });

    it('renames the product and its slug', async () => {
      const product = add();
      await service.update(admin, id(product), { name: 'Phone Y' });
      expect(product).toMatchObject({ name: 'Phone Y', slug: 'phone-y' });
    });

    it('checks a new category and brand', async () => {
      const product = add();
      await expect(
        service.update(admin, id(product), { categoryId: 'nope' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.update(admin, id(product), { brandId: 'nope' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('replaces the image and the gallery and deletes the old files', async () => {
      const product = add();
      await service.update(
        admin,
        id(product),
        {},
        { image: [png('new.png')], gallery: [png('n1.png'), png('n2.png')] },
      );
      expect(product.image).toBe('Products/p1/new.png');
      expect(product.gallery).toEqual([
        'Products/p1/n1.png',
        'Products/p1/n2.png',
      ]);
      expect(cloud.deleteAssets).toHaveBeenCalledWith({
        Keys: [{ Key: 'Products/p1/main.png' }, { Key: 'Products/p1/g1.png' }],
      });
    });

    it('keeps the old files when only fields change', async () => {
      const product = add();
      await service.update(admin, id(product), { stock: 9 });
      expect(cloud.deleteAssets).not.toHaveBeenCalled();
      expect(product.image).toBe('Products/p1/main.png');
    });

    it('deletes the new files when saving fails', async () => {
      const product = add();
      product.save.mockRejectedValue(new Error('db down'));
      await expect(
        service.update(admin, id(product), {}, { image: [png('new.png')] }),
      ).rejects.toThrow('db down');
      expect(cloud.deleteAssets).toHaveBeenCalledTimes(1);
      expect(cloud.deleteAssets).toHaveBeenCalledWith({
        Keys: [{ Key: 'Products/p1/new.png' }],
      });
    });
  });

  describe('changeStatus', () => {
    it('archives and restores a product', async () => {
      const product = add();
      await service.changeStatus(admin, id(product), {
        status: DeleteStatusEnum.ARCHIVE,
      });
      expect(product.status).toBe(DeleteStatusEnum.ARCHIVE);
      await service.changeStatus(admin, id(product), {
        status: DeleteStatusEnum.ACTIVE,
      });
      expect(product.status).toBe(DeleteStatusEnum.ACTIVE);
    });

    it('rejects the status it already has', async () => {
      const product = add({ status: DeleteStatusEnum.ARCHIVE });
      await expect(
        service.changeStatus(admin, id(product), {
          status: DeleteStatusEnum.ARCHIVE,
        }),
      ).rejects.toThrow(new BadRequestException('Product is already ARCHIVE'));
    });
  });

  describe('remove', () => {
    it('needs the product to be archived first', async () => {
      const product = add();
      await expect(service.remove(id(product))).rejects.toThrow(
        new BadRequestException('Archive the product first'),
      );
    });

    it('deletes an archived product and its bucket folder', async () => {
      const product = add({ status: DeleteStatusEnum.ARCHIVE });
      await service.remove(id(product));
      expect(products).toHaveLength(0);
      expect(cloud.deleteFolderByPrefix).toHaveBeenCalledWith({
        prefix: 'Products/p1/',
      });
    });

    it('throws when the product does not exist', async () => {
      await expect(service.remove('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
