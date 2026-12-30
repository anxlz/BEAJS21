import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DeleteStatusEnum } from '../../common/enum/delete.enum.js';
import { fakeRepository, makeDoc } from '../../../test/fake-store.js';
import { BrandService } from './brand.service.js';

vi.mock('../../common/utils/multer/local.multer.js', () => ({
  removeTempFiles: vi.fn(),
}));

describe('BrandService', () => {
  const admin = { _id: 'admin1' } as never;
  const file = { originalname: 'logo.png' } as never;
  let brands: Record<string, any>[];
  let products: Record<string, any>[];
  let brandRepository: ReturnType<typeof fakeRepository>;
  let productRepository: ReturnType<typeof fakeRepository>;
  let categoryRepository: ReturnType<typeof fakeRepository>;
  let cloud: Record<string, ReturnType<typeof vi.fn>>;
  let service: BrandService;

  beforeEach(() => {
    vi.clearAllMocks();
    // Quiet Warnings
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    brands = [];
    products = [];
    brandRepository = fakeRepository(brands);
    productRepository = fakeRepository(products);
    categoryRepository = fakeRepository([]);
    cloud = {
      uploadAsset: vi.fn(({ path }: { path: string }) =>
        Promise.resolve(`${path}/logo.png`),
      ),
      deleteAsset: vi.fn().mockResolvedValue(undefined),
      deleteFolderByPrefix: vi.fn().mockResolvedValue(undefined),
    };
    service = new BrandService(
      brandRepository as never,
      categoryRepository as never,
      productRepository as never,
      cloud as never,
    );
  });

  describe('create', () => {
    it('saves the name, slug, image and creator', async () => {
      const brand = await service.create(admin, { name: 'Nike Air' }, file);

      expect(brand).toMatchObject({
        name: 'Nike Air',
        slug: 'nike-air',
        createdBy: 'admin1',
      });
      expect(brand.image).toBe(`Brands/${brand.assetsId}/logo.png`);
    });

    it('adds a number when the slug is taken', async () => {
      brands.push(makeDoc({ name: 'Nike Air', slug: 'nike-air' }));
      const brand = await service.create(admin, { name: 'Nike-Air' }, file);
      expect(brand.slug).toBe('nike-air-2');
    });

    it('rejects a duplicate name ignoring case', async () => {
      brands.push(makeDoc({ name: 'Nike', slug: 'nike' }));
      await expect(
        service.create(admin, { name: 'NIKE' }, file),
      ).rejects.toThrow(new ConflictException('Brand already exists'));
      expect(cloud.uploadAsset).not.toHaveBeenCalled();
    });

    it('rejects an archived duplicate too', async () => {
      brands.push(
        makeDoc({
          name: 'Nike',
          slug: 'nike',
          status: DeleteStatusEnum.ARCHIVE,
        }),
      );
      await expect(
        service.create(admin, { name: 'nike' }, file),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a name without letters or numbers', async () => {
      await expect(
        service.create(admin, { name: '***' }, file),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('deletes the uploaded image when saving fails', async () => {
      brandRepository.createOne.mockRejectedValueOnce(new Error('db down'));
      await expect(
        service.create(admin, { name: 'Nike' }, file),
      ).rejects.toThrow('db down');
      expect(cloud.deleteAsset).toHaveBeenCalledWith({
        Key: expect.stringMatching(/^Brands\/.+\/logo\.png$/),
      });
    });
  });

  describe('findAll', () => {
    it('hides staff fields and archived brands from the public', async () => {
      await service.findAll({ page: 2, limit: 5 });
      expect(brandRepository.paginate).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: {},
          page: 2,
          limit: 5,
          projection: '-createdBy -updatedBy',
        }),
      );
    });

    it('lets an admin see archived brands and filter by status', async () => {
      await service.findAll(
        { page: 1, limit: 10, status: DeleteStatusEnum.ARCHIVE },
        admin,
      );
      const [{ filter, projection }] = brandRepository.paginate.mock.calls[0];
      expect(filter).toEqual({ paranoid: false, status: 0 });
      expect(projection).toBeUndefined();
    });

    it('escapes the search text', async () => {
      await service.findAll({ page: 1, limit: 10, search: 'a.b' });
      const [{ filter }] = brandRepository.paginate.mock.calls[0];
      expect(filter.$or[0].name.$regex).toBe('a\\.b');
    });
  });

  describe('findOne', () => {
    it('throws when the brand is missing or archived for the public', async () => {
      brands.push(makeDoc({ status: DeleteStatusEnum.ARCHIVE }));
      await expect(service.findOne(String(brands[0]._id))).rejects.toThrow(
        new NotFoundException('Brand not found'),
      );
    });

    it('lets an admin read an archived brand', async () => {
      brands.push(makeDoc({ status: DeleteStatusEnum.ARCHIVE }));
      expect(await service.findOne(String(brands[0]._id), admin)).toBe(
        brands[0],
      );
    });
  });

  describe('update', () => {
    it('needs at least one field', async () => {
      await expect(service.update(admin, 'x', {})).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects a name used by another brand', async () => {
      brands.push(makeDoc({ name: 'Adidas', slug: 'adidas' }));
      const nike = makeDoc({ name: 'Nike', slug: 'nike', image: 'old' });
      brands.push(nike);
      await expect(
        service.update(admin, String(nike._id), { name: 'adidas' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(nike.save).not.toHaveBeenCalled();
    });

    it('renames the brand and its slug', async () => {
      const nike = makeDoc({ name: 'Nike', slug: 'nike', image: 'old' });
      brands.push(nike);
      await service.update(admin, String(nike._id), { name: 'Nike Air' });
      expect(nike).toMatchObject({
        name: 'Nike Air',
        slug: 'nike-air',
        updatedBy: 'admin1',
      });
      expect(nike.save).toHaveBeenCalled();
    });

    it('keeps the slug when only the case changes', async () => {
      const nike = makeDoc({ name: 'Nike', slug: 'nike', image: 'old' });
      brands.push(nike);
      await service.update(admin, String(nike._id), { name: 'NIKE' });
      expect(nike).toMatchObject({ name: 'NIKE', slug: 'nike' });
    });

    it('can keep its own name', async () => {
      const nike = makeDoc({ name: 'Nike', slug: 'nike', image: 'old' });
      brands.push(nike);
      await expect(
        service.update(admin, String(nike._id), { name: 'Nike' }),
      ).resolves.toBe(nike);
    });

    it('replaces the image and deletes the old one', async () => {
      const nike = makeDoc({
        name: 'Nike',
        slug: 'nike',
        assetsId: 'a1',
        image: 'Brands/a1/old.png',
      });
      brands.push(nike);
      await service.update(admin, String(nike._id), {}, file);
      expect(nike.image).toBe('Brands/a1/logo.png');
      expect(cloud.deleteAsset).toHaveBeenCalledWith({
        Key: 'Brands/a1/old.png',
      });
    });

    it('deletes the new image when saving fails', async () => {
      const nike = makeDoc({
        name: 'Nike',
        slug: 'nike',
        assetsId: 'a1',
        image: 'Brands/a1/old.png',
      });
      nike.save.mockRejectedValue(new Error('db down'));
      brands.push(nike);
      await expect(
        service.update(admin, String(nike._id), {}, file),
      ).rejects.toThrow('db down');
      expect(cloud.deleteAsset).toHaveBeenCalledTimes(1);
      expect(cloud.deleteAsset).toHaveBeenCalledWith({
        Key: 'Brands/a1/logo.png',
      });
    });

    it('throws when the brand does not exist', async () => {
      await expect(
        service.update(admin, 'missing', { name: 'Nike' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('changeStatus', () => {
    it('rejects the status it already has', async () => {
      const nike = makeDoc({ name: 'Nike' });
      brands.push(nike);
      await expect(
        service.changeStatus(admin, String(nike._id), {
          status: DeleteStatusEnum.ACTIVE,
        }),
      ).rejects.toThrow(new BadRequestException('Brand is already ACTIVE'));
    });

    it('blocks the archive while products use the brand', async () => {
      const nike = makeDoc({ name: 'Nike' });
      brands.push(nike);
      products.push(
        makeDoc({ brandId: nike._id }),
        makeDoc({ brandId: nike._id, status: DeleteStatusEnum.ARCHIVE }),
      );
      await expect(
        service.changeStatus(admin, String(nike._id), {
          status: DeleteStatusEnum.ARCHIVE,
        }),
      ).rejects.toThrow(new ConflictException('Brand is used by 2 product(s)'));
      expect(nike.save).not.toHaveBeenCalled();
    });

    it('archives an unused brand', async () => {
      const nike = makeDoc({ name: 'Nike' });
      brands.push(nike);
      await service.changeStatus(admin, String(nike._id), {
        status: DeleteStatusEnum.ARCHIVE,
      });
      expect(nike).toMatchObject({ status: 0, updatedBy: 'admin1' });
      expect(nike.save).toHaveBeenCalled();
    });

    it('restores an archived brand', async () => {
      const nike = makeDoc({ name: 'Nike', status: DeleteStatusEnum.ARCHIVE });
      brands.push(nike);
      await service.changeStatus(admin, String(nike._id), {
        status: DeleteStatusEnum.ACTIVE,
      });
      expect(nike.status).toBe(DeleteStatusEnum.ACTIVE);
    });
  });

  describe('remove', () => {
    it('needs the brand to be archived first', async () => {
      const nike = makeDoc({ name: 'Nike' });
      brands.push(nike);
      await expect(service.remove(String(nike._id))).rejects.toThrow(
        new BadRequestException('Archive the brand first'),
      );
    });

    it('blocks the delete while products use the brand', async () => {
      const nike = makeDoc({ name: 'Nike', status: DeleteStatusEnum.ARCHIVE });
      brands.push(nike);
      products.push(makeDoc({ brandId: nike._id }));
      await expect(service.remove(String(nike._id))).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(brands).toHaveLength(1);
    });

    it('deletes the brand, its links and its bucket folder', async () => {
      const nike = makeDoc({
        name: 'Nike',
        assetsId: 'a1',
        status: DeleteStatusEnum.ARCHIVE,
      });
      brands.push(nike);
      await service.remove(String(nike._id));

      expect(brands).toHaveLength(0);
      expect(categoryRepository.updateMany).toHaveBeenCalledWith({
        filter: { brandIds: nike._id, paranoid: false },
        update: { $pull: { brandIds: nike._id } },
      });
      expect(cloud.deleteFolderByPrefix).toHaveBeenCalledWith({
        prefix: 'Brands/a1/',
      });
    });

    it('still succeeds when the bucket cleanup fails', async () => {
      const nike = makeDoc({
        name: 'Nike',
        assetsId: 'a1',
        status: DeleteStatusEnum.ARCHIVE,
      });
      brands.push(nike);
      cloud.deleteFolderByPrefix.mockRejectedValue(new Error('s3 down'));
      await expect(service.remove(String(nike._id))).resolves.toBeUndefined();
      expect(brands).toHaveLength(0);
    });
  });
});
