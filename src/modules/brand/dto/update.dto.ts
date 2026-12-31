import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Trim } from '../../../common/decorator/trim.decorator.js';
import { DeleteStatusEnum } from '../../../common/enum/delete.enum.js';
import { EmptyToUndefined } from '../../../common/decorator/empty.decorator.js';

export class BrandIdDto {
  @IsMongoId()
  brandId: string;
}

export class UpdateBrandDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 50)
  name?: string;
}

export class ChangeBrandStatusDto {
  @EmptyToUndefined()
  @Type(() => Number)
  @IsEnum(DeleteStatusEnum)
  status: DeleteStatusEnum;
}

export class FindAllBrandsDto {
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
  @Length(1, 50)
  search?: string;

  // Admin Only
  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsEnum(DeleteStatusEnum)
  status?: DeleteStatusEnum;
}
