import type { Types } from 'mongoose';
import type { DeleteStatusEnum } from '../enum/delete.enum.js';
import type { IProduct } from './product.interface.js';
import type { IUser } from './user.interface.js';

export interface ICartProduct {
  productId: string | Types.ObjectId | IProduct;
  quantity: number;
}

export interface ICart {
  createdBy: string | Types.ObjectId | IUser;
  products: ICartProduct[];
  status: DeleteStatusEnum;
  createdAt?: Date;
  updatedAt?: Date;
}
