import { Module } from "@nestjs/common";
import { FileStorageModule } from "../files/storage/storage.module";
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
 * 平台级用户管理 + 当前用户资源（/me）。
 * User 是全局表，走 `prisma.scoped`；租户成员关系由 tenancy 模块维护。
 */
@Module({
  imports: [FileStorageModule],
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
