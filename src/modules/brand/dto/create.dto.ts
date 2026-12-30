import { IsString, Length } from 'class-validator';
import { Trim } from '../../../common/decorator/trim.decorator.js';
import type { IBrand } from '../../../common/interface/brand.interface.js';

export class CreateBrandDto implements Partial<IBrand> {
  @Trim()
  @IsString()
  @Length(2, 50)
  name: string;
}
