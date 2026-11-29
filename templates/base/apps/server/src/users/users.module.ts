import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { UploadModule } from "../files/upload/upload.module";
import { UsersController } from "./users.controller";
import { MeController } from "./me.controller";
import { MeSessionsController } from "./me-sessions.controller";
import { MeService } from "./me.service";
import { MeSessionsService } from "./me-sessions.service";
import { AssetUrlService } from "./assets/asset-url.service";
import { MeAssetsController } from "./assets/user-assets.controller";
import { PublicAssetsController } from "./assets/public-assets.controller";
import { UserAssetsRepository } from "./assets/user-assets.repository";
import { UserAssetsService } from "./assets/user-assets.service";
import { UsersRepository } from "./repositories/users.repository";
import { UsersService } from "./users.service";

/**
 * 部署成员管理 + 当前用户资源（/me）。
 * 单租户部署：用户就是当前部署的成员，角色是部署级角色。
 */
@Module({
  imports: [AuthModule, UploadModule],
  controllers: [
    UsersController,
    MeController,
    MeSessionsController,
    MeAssetsController,
    PublicAssetsController,
  ],
  providers: [
    UsersService,
    MeService,
    MeSessionsService,
    UsersRepository,
    UserAssetsRepository,
    UserAssetsService,
    AssetUrlService,
  ],
})
export class UsersModule {}
