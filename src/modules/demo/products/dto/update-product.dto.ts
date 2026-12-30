import { z } from 'zod';
import { createDemoProductSchema } from './create-product.dto.js';

export const updateDemoProductSchema = createDemoProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export type UpdateDemoProductDto = z.infer<typeof updateDemoProductSchema>;
