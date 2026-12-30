import { Test, TestingModule } from '@nestjs/testing';
import { DemoProductsController } from './demo-products.controller.js';
import { DemoProductsService } from './demo-products.service.js';

describe('DemoProductsController', () => {
  let controller: DemoProductsController;
  let service: DemoProductsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DemoProductsController],
      providers: [DemoProductsService],
    }).compile();

    controller = module.get<DemoProductsController>(DemoProductsController);
    service = module.get<DemoProductsService>(DemoProductsService);
  });

  it('creates through the service', () => {
    const spy = vi.spyOn(service, 'create');
    const result = controller.create({ name: 'Phone', price: 100 });

    expect(spy).toHaveBeenCalledWith({ name: 'Phone', price: 100 });
    expect(result.message).toBe('Product Created');
  });

  it('lists products with defaults', () => {
    expect(controller.findAll()).toMatchObject({
      total: 0,
      page: 1,
      limit: 10,
    });
  });
});
