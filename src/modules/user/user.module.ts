import { Module } from '@nestjs/common';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';

// Global Shared Module
@Module({
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
