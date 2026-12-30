import type { LanguageEnum } from '../enum/security.enum.js';
import type {
  GenderEnum,
  ProviderEnum,
  RoleEnum,
  UserStatusEnum,
} from '../enum/user.enum.js';

export interface IUser {
  firstName: string;
  lastName: string;
  // Virtual Field
  username?: string;
  email: string;
  password: string;
  phone?: string;
  lang: LanguageEnum;
  gender: GenderEnum;
  role: RoleEnum;
  provider: ProviderEnum;
  status: UserStatusEnum;
  DOB?: Date;
  confirmEmail?: Date;
  image?: string;
  profilePicture?: string;
  profileCoverPictures?: string[];
  changeCredentialsTime?: Date;
}
