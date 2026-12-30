import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { IUser } from '../interface/user.interface.js';
import { User } from '../../model/user.model.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class UserRepository extends BaseRepository<IUser> {
  constructor(
    @InjectModel(User.name) protected override readonly model: Model<IUser>,
  ) {
    super(model);
  }
}
