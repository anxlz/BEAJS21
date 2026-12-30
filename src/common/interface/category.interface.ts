import type { Types } from 'mongoose';
import type { DeleteStatusEnum } from '../enum/delete.enum.js';
import type { IBrand } from './brand.interface.js';
import type { IUser } from './user.interface.js';

export interface ICategory {
  name: string;
  slug: string;
  assetsId: string;
  image: string;
  // Parent Category
  parentId?: string | Types.ObjectId | ICategory;
  brandIds?: string[] | Types.ObjectId[] | IBrand[];
  status: DeleteStatusEnum;
  createdBy: string | Types.ObjectId | IUser;
  updatedBy?: string | Types.ObjectId | IUser;
  createdAt?: Date;
  updatedAt?: Date;
}
