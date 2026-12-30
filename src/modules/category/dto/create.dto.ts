import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { Trim } from '../../../common/decorator/trim.decorator.js';

// One Or Many
export const toIdList = ({ value }: { value: unknown }): unknown => {
  if (value === undefined) {
    return undefined;
  }
  if (value === '') {
    return [];
  }
  return Array.isArray(value) ? value : [value];
};

export class CreateCategoryDto {
  @Trim()
  @IsString()
  @Length(2, 50)
  name: string;

  @IsOptional()
  @IsMongoId()
  parentId?: string;

  @IsOptional()
  @Transform(toIdList)
  @IsArray()
  @ArrayUnique()
  @IsMongoId({ each: true })
  brandIds?: string[];
}
