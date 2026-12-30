import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from './response.interceptor.js';

const run = (value: unknown, statusCode = 200, type = 'http') => {
  const context = {
    getType: () => type,
    switchToHttp: () => ({ getResponse: () => ({ statusCode }) }),
  };
  return lastValueFrom(
    new ResponseInterceptor().intercept(context as never, {
      handle: () => of(value),
    }),
  );
};

describe('ResponseInterceptor', () => {
  it('adds success and the status code', async () => {
    expect(await run({ message: 'Done', data: { id: 1 } }, 201)).toEqual({
      success: true,
      statusCode: 201,
      message: 'Done',
      data: { id: 1 },
    });
  });

  it('keeps the original fields', async () => {
    expect(await run({ total: 2, products: [] })).toEqual({
      success: true,
      statusCode: 200,
      total: 2,
      products: [],
    });
  });

  it('leaves text, arrays and empty results alone', async () => {
    expect(await run('Hello World!')).toBe('Hello World!');
    expect(await run([1, 2])).toEqual([1, 2]);
    expect(await run(undefined)).toBeUndefined();
    expect(await run(null)).toBeNull();
  });

  it('skips other context types', async () => {
    expect(await run({ a: 1 }, 200, 'ws')).toEqual({ a: 1 });
  });
});
