import type { Types } from 'mongoose';
import type { DeleteStatusEnum } from '../enum/delete.enum.js';
import type { IUser } from './user.interface.js';

export interface IBrand {
  name: string;
  slug: string;
  assetsId: string;
  image: string;
  status: DeleteStatusEnum;
  createdBy: string | Types.ObjectId | IUser;
  updatedBy?: string | Types.ObjectId | IUser;
  createdAt?: Date;
  updatedAt?: Date;
}
