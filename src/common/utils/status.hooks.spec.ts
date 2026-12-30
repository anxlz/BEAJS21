import { DeleteStatusEnum } from '../enum/delete.enum.js';
import { addStatusHooks } from './status.hooks.js';

type Hook = { names: string[]; run: (this: unknown) => void };

// Collect Registered Hooks
const setup = () => {
  const hooks: Hook[] = [];
  const schema = {
    pre: (names: string[], run: Hook['run']) => hooks.push({ names, run }),
  };
  addStatusHooks(schema as never);
  return hooks;
};

// Fake Query
const runHook = (hook: Hook, filter: Record<string, unknown>) => {
  const query = {
    getFilter: () => filter,
    setQuery: vi.fn(),
  };
  hook.run.call(query);
  return query.setQuery;
};

describe('addStatusHooks', () => {
  it('registers a read hook and a delete hook', () => {
    const [read, remove] = setup();
    expect(read.names).toEqual(['find', 'findOne', 'countDocuments']);
    expect(remove.names).toEqual([
      'deleteOne',
      'deleteMany',
      'findOneAndDelete',
    ]);
  });

  it('hides archived documents on reads', () => {
    const [read] = setup();
    expect(runHook(read, { name: 'a' })).toHaveBeenCalledWith({
      name: 'a',
      status: { $ne: DeleteStatusEnum.ARCHIVE },
    });
  });

  it('shows archived documents when paranoid is false', () => {
    const [read] = setup();
    expect(runHook(read, { paranoid: false })).not.toHaveBeenCalled();
  });

  it('deletes only archived documents', () => {
    const [, remove] = setup();
    expect(runHook(remove, { _id: '1' })).toHaveBeenCalledWith({
      _id: '1',
      status: DeleteStatusEnum.ARCHIVE,
    });
  });

  it('deletes anything when force is true', () => {
    const [, remove] = setup();
    expect(runHook(remove, { force: true })).not.toHaveBeenCalled();
  });
});
