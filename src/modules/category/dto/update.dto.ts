import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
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
import { toIdList } from './create.dto.js';
import { EmptyToUndefined } from '../../../common/decorator/empty.decorator.js';

// Null Means Root
const toNull = ({ value }: { value: unknown }): unknown =>
  value === 'null' || value === '' ? null : value;

export class CategoryIdDto {
  @IsMongoId()
  categoryId: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 50)
  name?: string;

  // Null Makes Root
  @IsOptional()
  @Transform(toNull)
  @IsMongoId()
  parentId?: string | null;

  @IsOptional()
  @Transform(toIdList)
  @IsArray()
  @ArrayUnique()
  @IsMongoId({ each: true })
  brandIds?: string[];
}

export class ChangeCategoryStatusDto {
  @EmptyToUndefined()
  @Type(() => Number)
  @IsEnum(DeleteStatusEnum)
  status: DeleteStatusEnum;
}

export class FindAllCategoriesDto {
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

  // Null Gives Roots
  @IsOptional()
  @Transform(toNull)
  @IsMongoId()
  parentId?: string | null;

  @IsOptional()
  @IsMongoId()
  brandId?: string;

  // Admin Only
  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsEnum(DeleteStatusEnum)
  status?: DeleteStatusEnum;
}
