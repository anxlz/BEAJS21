import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';
import { DeleteStatusEnum } from '../common/enum/delete.enum.js';
import type { IProduct } from '../common/interface/product.interface.js';
import { addStatusHooks } from '../common/utils/status.hooks.js';
import { Brand } from './brand.model.js';
import { Category } from './category.model.js';
import { User } from './user.model.js';

@Schema({
  timestamps: true,
  strictQuery: true,
  toObject: { virtuals: true },
  toJSON: { virtuals: true },
})
export class Product implements IProduct {
  @Prop({
    type: String,
    required: true,
    minlength: 2,
    maxlength: 5000,
    trim: true,
  })
  name: string;

  @Prop({ type: String, minlength: 2, maxlength: 50000, trim: true })
  description?: string;

  // Unique Link Name
  @Prop({ type: String, required: true, unique: true })
  slug: string;

  // Bucket Folder Id
  @Prop({ type: String, required: true })
  assetsId: string;

  // Bucket Key
  @Prop({ type: String, required: true })
  image: string;

  // Bucket Keys
  @Prop({ type: [String], default: [] })
  gallery: string[];

  @Prop({ type: Number, min: 0, default: 0 })
  stock: number;

  @Prop({ type: Number, min: 0, max: 5, default: 0 })
  rating: number;

  @Prop({ type: Number, min: 0, required: true })
  originalPrice: number;

  @Prop({ type: Number, min: 0, required: true })
  salePrice: number;

  @Prop({ type: Number, min: 0, max: 100, default: 0 })
  discountPercent: number;

  // Price After Discount
  @Prop({ type: Number, min: 0, required: true })
  finalPrice: number;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Category.name,
    required: true,
  })
  categoryId: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Brand.name,
    required: true,
  })
  brandId: Types.ObjectId;

  @Prop({
    type: Number,
    enum: DeleteStatusEnum,
    default: DeleteStatusEnum.ACTIVE,
  })
  status: DeleteStatusEnum;

  @Prop({
    type: [{ type: MongooseSchema.Types.ObjectId, ref: User.name }],
    default: [],
  })
  notifyUsers: Types.ObjectId[];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name, required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name })
  updatedBy?: Types.ObjectId;
}

const productSchema = SchemaFactory.createForClass(Product);

// Filter Indexes
productSchema.index({ brandId: 1, status: 1 });
productSchema.index({ categoryId: 1, status: 1 });
productSchema.index({ status: 1, createdAt: -1 });
addStatusHooks(productSchema);

export type HProduct = HydratedDocument<IProduct>;

export const ProductModel = MongooseModule.forFeature([
  { name: Product.name, schema: productSchema },
]);
