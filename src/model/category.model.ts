import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';
import { DeleteStatusEnum } from '../common/enum/delete.enum.js';
import type { ICategory } from '../common/interface/category.interface.js';
import { addStatusHooks } from '../common/utils/status.hooks.js';
import { Brand } from './brand.model.js';
import { User } from './user.model.js';

@Schema({
  timestamps: true,
  strictQuery: true,
  toObject: { virtuals: true },
  toJSON: { virtuals: true },
})
export class Category implements ICategory {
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

  // Root Has None
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Category' })
  parentId?: Types.ObjectId;

  @Prop({
    type: [{ type: MongooseSchema.Types.ObjectId, ref: Brand.name }],
    default: [],
  })
  brandIds: Types.ObjectId[];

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

const categorySchema = SchemaFactory.createForClass(Category);

// Children Index
categorySchema.index({ parentId: 1, status: 1 });
// List Index
categorySchema.index({ status: 1, createdAt: -1 });
addStatusHooks(categorySchema);

export type HCategory = HydratedDocument<ICategory>;

export const CategoryModel = MongooseModule.forFeature([
  { name: Category.name, schema: categorySchema },
]);
