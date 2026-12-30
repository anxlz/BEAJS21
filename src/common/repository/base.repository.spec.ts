import { BaseRepository } from './base.repository.js';

class TestRepository extends BaseRepository<{ name: string }> {}

// Query With Exec
const query = <T>(value: T) => ({ exec: vi.fn().mockResolvedValue(value) });

describe('BaseRepository', () => {
  const model = {
    create: vi.fn(),
    findOne: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    updateOne: vi.fn(),
    updateMany: vi.fn(),
    deleteOne: vi.fn(),
  };
  let repository: TestRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new TestRepository(model as never);
  });

  it('createOne returns the first created document', async () => {
    model.create.mockResolvedValue([{ name: 'a' }]);
    expect(await repository.createOne({ data: { name: 'a' } })).toEqual({
      name: 'a',
    });
    expect(model.create).toHaveBeenCalledWith([{ name: 'a' }]);
  });

  it('findOne passes the filter, projection and options', async () => {
    model.findOne.mockReturnValue(query({ name: 'a' }));
    await repository.findOne({
      filter: { name: 'a' },
      projection: 'name',
      options: { lean: true },
    });
    expect(model.findOne).toHaveBeenCalledWith({ name: 'a' }, 'name', {
      lean: true,
    });
  });

  it('find uses an empty filter by default', async () => {
    model.find.mockReturnValue(query([]));
    expect(await repository.find()).toEqual([]);
    expect(model.find).toHaveBeenCalledWith({}, undefined, undefined);
  });

  it('paginate counts the pages and skips earlier ones', async () => {
    model.countDocuments.mockReturnValue(query(25));
    model.find.mockReturnValue(query([{ name: 'a' }]));

    const result = await repository.paginate({
      filter: { name: 'a' },
      page: 2,
      limit: 10,
    });

    expect(result).toEqual({
      count: 25,
      limit: 10,
      pages: 3,
      currentPage: 2,
      docs: [{ name: 'a' }],
    });
    expect(model.find).toHaveBeenCalledWith({ name: 'a' }, undefined, {
      skip: 10,
      limit: 10,
    });
  });

  it('paginate gives zero pages when nothing matches', async () => {
    model.countDocuments.mockReturnValue(query(0));
    model.find.mockReturnValue(query([]));
    expect(await repository.paginate()).toMatchObject({
      count: 0,
      pages: 0,
      currentPage: 1,
      limit: 10,
    });
  });

  it('countDocuments, updates and delete call the model', async () => {
    model.countDocuments.mockReturnValue(query(3));
    model.updateOne.mockReturnValue(query({ matchedCount: 1 }));
    model.updateMany.mockReturnValue(query({ matchedCount: 2 }));
    model.deleteOne.mockReturnValue(query({ deletedCount: 1 }));

    expect(await repository.countDocuments({ filter: { name: 'a' } })).toBe(3);
    await repository.updateOne({
      filter: { name: 'a' },
      update: { name: 'b' },
    });
    await repository.updateMany({ filter: {}, update: { name: 'c' } });
    await repository.deleteOne({ filter: { name: 'b' } });

    expect(model.updateOne).toHaveBeenCalledWith({ name: 'a' }, { name: 'b' });
    expect(model.updateMany).toHaveBeenCalledWith({}, { name: 'c' });
    expect(model.deleteOne).toHaveBeenCalledWith({ name: 'b' });
  });
});
