import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Trim } from '../../../common/decorator/trim.decorator.js';
import { DeleteStatusEnum } from '../../../common/enum/delete.enum.js';
import { EmptyToUndefined } from '../../../common/decorator/empty.decorator.js';

export class ProductIdDto {
  @IsMongoId()
  productId: string;
}

// Checked In Service
export class UpdateProductDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 500)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 50000)
  description?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  originalPrice?: number;

  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salePrice?: number;

  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  discountPercent?: number;

  @IsOptional()
  @IsMongoId()
  categoryId?: string;

  @IsOptional()
  @IsMongoId()
  brandId?: string;
}

export class ChangeProductStatusDto {
  @EmptyToUndefined()
  @Type(() => Number)
  @IsEnum(DeleteStatusEnum)
  status: DeleteStatusEnum;
}

export class FindAllProductsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @IsOptional()
  @Trim()
  @IsString()
  @Length(1, 100)
  search?: string;

  @IsOptional()
  @IsMongoId()
  brandId?: string;

  @IsOptional()
  @IsMongoId()
  categoryId?: string;

  // Admin Only
  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsEnum(DeleteStatusEnum)
  status?: DeleteStatusEnum;
}
