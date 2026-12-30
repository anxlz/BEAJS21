import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';
import { DeleteStatusEnum } from '../common/enum/delete.enum.js';
import type { IBrand } from '../common/interface/brand.interface.js';
import { addStatusHooks } from '../common/utils/status.hooks.js';
import { User } from './user.model.js';

@Schema({
  timestamps: true,
  strictQuery: true,
  toObject: { virtuals: true },
  toJSON: { virtuals: true },
})
export class Brand implements IBrand {
  @Prop({
    type: String,
    required: true,
    minlength: 2,
    maxlength: 50,
    trim: true,
  })
  name: string;

  // Unique Link Name
  @Prop({ type: String, required: true, unique: true })
  slug: string;

  // Bucket Folder Id
  @Prop({ type: String, required: true })
  assetsId: string;

  // Bucket Key
  @Prop({ type: String, required: true })
  image: string;

  @Prop({
    type: Number,
    enum: DeleteStatusEnum,
    default: DeleteStatusEnum.ACTIVE,
  })
  status: DeleteStatusEnum;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name, required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name })
  updatedBy?: Types.ObjectId;
}

const brandSchema = SchemaFactory.createForClass(Brand);

// List Index
brandSchema.index({ status: 1, createdAt: -1 });
addStatusHooks(brandSchema);

export type HBrand = HydratedDocument<IBrand>;

export const BrandModel = MongooseModule.forFeature([
  { name: Brand.name, schema: brandSchema },
]);
