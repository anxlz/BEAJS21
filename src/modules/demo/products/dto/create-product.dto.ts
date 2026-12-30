import { z } from 'zod';

export const createDemoProductSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  price: z.number().positive(),
  stock: z.number().int().min(0).optional(),
});

export type CreateDemoProductDto = z.infer<typeof createDemoProductSchema>;
