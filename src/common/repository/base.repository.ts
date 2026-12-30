import type {
  HydratedDocument,
  Model,
  ProjectionType,
  QueryFilter,
  QueryOptions,
  UpdateQuery,
} from 'mongoose';
import type { IPaginate } from '../interface/paginate.interface.js';

// Hook Flags
type HookFilter<TRawDocument> = QueryFilter<TRawDocument> & {
  paranoid?: boolean;
  force?: boolean;
};

export abstract class BaseRepository<TRawDocument> {
  constructor(protected readonly model: Model<TRawDocument>) {}

  // Loose Types Inside
  private get db(): any {
    return this.model;
  }

  async createOne({
    data,
  }: {
    data: Partial<TRawDocument>;
  }): Promise<HydratedDocument<TRawDocument>> {
    const [document] = await this.db.create([data]);
    return document;
  }

  async findOne({
    filter,
    projection,
    options,
  }: {
    filter?: HookFilter<TRawDocument>;
    projection?: ProjectionType<TRawDocument> | null;
    options?: QueryOptions<TRawDocument> | null;
  }): Promise<HydratedDocument<TRawDocument> | null> {
    return await this.db.findOne(filter, projection, options).exec();
  }

  async find({
    filter,
    projection,
    options,
  }: {
    filter?: HookFilter<TRawDocument>;
    projection?: ProjectionType<TRawDocument> | null;
    options?: QueryOptions<TRawDocument> | null;
  } = {}): Promise<HydratedDocument<TRawDocument>[]> {
    return await this.db.find(filter ?? {}, projection, options).exec();
  }

  async paginate({
    filter,
    projection,
    options,
    page = 1,
    limit = 10,
  }: {
    filter?: HookFilter<TRawDocument>;
    projection?: ProjectionType<TRawDocument> | null;
    options?: QueryOptions<TRawDocument> | null;
    page?: number;
    limit?: number;
  } = {}): Promise<IPaginate<HydratedDocument<TRawDocument>>> {
    const count: number = await this.db.countDocuments(filter ?? {}).exec();
    const docs: HydratedDocument<TRawDocument>[] = await this.db
      .find(filter ?? {}, projection, {
        ...options,
        skip: (page - 1) * limit,
        limit,
      })
      .exec();

    return {
      count,
      limit,
      pages: Math.ceil(count / limit),
      currentPage: page,
      docs,
    };
  }

  async countDocuments({
    filter,
  }: {
    filter?: HookFilter<TRawDocument>;
  } = {}): Promise<number> {
    return await this.db.countDocuments(filter ?? {}).exec();
  }

  async updateOne({
    filter,
    update,
  }: {
    filter: HookFilter<TRawDocument>;
    update: UpdateQuery<TRawDocument>;
  }) {
    return await this.db.updateOne(filter, update).exec();
  }

  async updateMany({
    filter,
    update,
  }: {
    filter: HookFilter<TRawDocument>;
    update: UpdateQuery<TRawDocument>;
  }) {
    return await this.db.updateMany(filter, update).exec();
  }

  async deleteOne({ filter }: { filter: HookFilter<TRawDocument> }) {
    return await this.db.deleteOne(filter).exec();
  }
}
