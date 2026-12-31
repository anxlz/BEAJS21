import { Type } from 'class-transformer';
import {
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { IsGTE } from '../../../common/decorator/gte.decorator.js';
import { Trim } from '../../../common/decorator/trim.decorator.js';
import type { IProduct } from '../../../common/interface/product.interface.js';
import { EmptyToUndefined } from '../../../common/decorator/empty.decorator.js';

export class CreateProductDto implements Partial<IProduct> {
  @Trim()
  @IsString()
  @Length(2, 500)
  name: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 50000)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock: number = 0;

  @EmptyToUndefined()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  originalPrice: number;

  // Not Below Original
  @EmptyToUndefined()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsGTE('originalPrice')
  salePrice: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  discountPercent: number = 0;

  @IsMongoId()
  categoryId: string;

  @IsMongoId()
  brandId: string;
}
