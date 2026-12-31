import { DeleteStatusEnum } from '../src/common/enum/delete.enum.js';

type Item = Record<string, any>;

// Has Mongo Operators
const isOperator = (value: unknown): value is Record<string, any> =>
  !!value &&
  typeof value === 'object' &&
  Object.keys(value).some((key) => key.startsWith('$'));

// Tiny Filter Match
export const matches = (item: Item, filter: Item = {}): boolean =>
  Object.entries(filter).every(([key, value]) => {
    if (key === 'paranoid' || key === 'force') {
      return true;
    }
    if (key === '$or') {
      return (value as Item[]).some((part) => matches(item, part));
    }
    const field = item[key];
    if (isOperator(value)) {
      if ('$regex' in value) {
        return new RegExp(value.$regex, value.$options).test(String(field));
      }
      if ('$ne' in value) {
        return String(field) !== String(value.$ne);
      }
      if ('$gte' in value) {
        return Number(field) >= Number(value.$gte);
      }
      if ('$in' in value) {
        return (value.$in as unknown[]).map(String).includes(String(field));
      }
    }
    // Array Field Contains
    if (Array.isArray(field)) {
      return field.map(String).includes(String(value));
    }
    return String(field ?? null) === String(value ?? null);
  });

// Mimics Status Hook
const visible = (item: Item, filter: Item = {}) =>
  filter.paranoid === false || item.status !== DeleteStatusEnum.ARCHIVE;

let counter = 0;

// Document With Save
export const makeDoc = (data: Item = {}): Item => {
  counter += 1;
  const doc: Item = {
    _id: counter.toString(16).padStart(24, '0'),
    status: DeleteStatusEnum.ACTIVE,
    ...data,
    save: vi.fn().mockResolvedValue(undefined),
    set(values: Item) {
      Object.assign(doc, values);
    },
    toJSON: () => {
      const { save: _save, set: _set, toJSON: _json, ...rest } = doc;
      return rest;
    },
  };
  return doc;
};

// Array Repository
export const fakeRepository = (store: Item[]) => ({
  store,
  findOne: vi.fn(({ filter }: { filter?: Item } = {}) =>
    Promise.resolve(
      store.find((i) => visible(i, filter) && matches(i, filter)) ?? null,
    ),
  ),
  find: vi.fn(({ filter }: { filter?: Item } = {}) =>
    Promise.resolve(
      store.filter((i) => visible(i, filter) && matches(i, filter)),
    ),
  ),
  countDocuments: vi.fn(({ filter }: { filter?: Item } = {}) =>
    Promise.resolve(
      store.filter((i) => visible(i, filter) && matches(i, filter)).length,
    ),
  ),
  createOne: vi.fn(({ data }: { data: Item }) => {
    const doc = makeDoc(data);
    store.push(doc);
    return Promise.resolve(doc);
  }),
  deleteOne: vi.fn(({ filter }: { filter?: Item }) => {
    // Hook Deletes Archived
    const found = store.find(
      (i) =>
        matches(i, filter) &&
        (filter?.force === true || i.status === DeleteStatusEnum.ARCHIVE),
    );
    if (found) {
      store.splice(store.indexOf(found), 1);
    }
    return Promise.resolve({ deletedCount: found ? 1 : 0 });
  }),
  updateMany: vi.fn().mockResolvedValue({ matchedCount: 0 }),
  paginate: vi.fn().mockResolvedValue({
    count: 0,
    limit: 10,
    pages: 0,
    currentPage: 1,
    docs: [],
  }),
});
