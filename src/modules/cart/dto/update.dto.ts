import { Type } from 'class-transformer';
import { IsInt, IsMongoId, Min } from 'class-validator';

export class CartProductIdDto {
  @IsMongoId()
  productId: string;
}

export class UpdateQuantityDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}
