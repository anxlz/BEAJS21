import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';
import { DeleteStatusEnum } from '../common/enum/delete.enum.js';
import type {
  ICart,
  ICartProduct,
} from '../common/interface/cart.interface.js';
import { Product } from './product.model.js';
import { User } from './user.model.js';

@Schema({ _id: false })
export class CartProduct implements ICartProduct {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Product.name,
    required: true,
  })
  productId: Types.ObjectId;

  @Prop({ type: Number, min: 1, required: true })
  quantity: number;
}

const cartProductSchema = SchemaFactory.createForClass(CartProduct);

@Schema({ timestamps: true, strictQuery: true })
export class Cart implements ICart {
  // Cart Per User
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: User.name,
    required: true,
    unique: true,
  })
  createdBy: Types.ObjectId;

  @Prop({ type: [cartProductSchema], default: [] })
  products: CartProduct[];

  @Prop({
    type: Number,
    enum: DeleteStatusEnum,
    default: DeleteStatusEnum.ACTIVE,
  })
  status: DeleteStatusEnum;
}

export const cartSchema = SchemaFactory.createForClass(Cart);

export type HCart = HydratedDocument<ICart>;

export const CartModel = MongooseModule.forFeature([
  { name: Cart.name, schema: cartSchema },
]);
