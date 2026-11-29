import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PermissionsController } from "./permissions.controller";
import { PermissionsService } from "./permissions.service";
import { PermissionsRepository } from "./repositories/permissions.repository";

/** 权限点目录（只读） */
@Module({
  imports: [AuthModule],
  controllers: [PermissionsController],
  providers: [PermissionsService, PermissionsRepository],
})
export class PermissionsModule {}
