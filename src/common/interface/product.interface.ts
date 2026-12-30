import type { Types } from 'mongoose';
import type { DeleteStatusEnum } from '../enum/delete.enum.js';
import type { IBrand } from './brand.interface.js';
import type { ICategory } from './category.interface.js';
import type { IUser } from './user.interface.js';

export interface IProduct {
  name: string;
  description?: string;
  slug: string;
  assetsId: string;
  image: string;
  gallery: string[];
  stock: number;
  rating: number;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  finalPrice: number;
  categoryId: string | ICategory | Types.ObjectId;
  brandId: string | IBrand | Types.ObjectId;
  status: DeleteStatusEnum;
  notifyUsers: string[] | Types.ObjectId[] | IUser[];
  createdBy: string | Types.ObjectId | IUser;
  updatedBy?: string | Types.ObjectId | IUser;
  createdAt?: Date;
  updatedAt?: Date;
}
