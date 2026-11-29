import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { RateLimitGuard } from "./common/guards/rate-limit.guard";
import { AuditModule } from "./audit/audit.module";
import { LoggingModule } from "./logging/logging.module";
import { LogsModule } from "./logs/logs.module";
import { PrismaModule } from "./prisma/prisma.module";
import { RedisModule } from "./redis/redis.module";
import { AppConfigModule } from "./config/config.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { RolesModule } from "./roles/roles.module";
import { PermissionsModule } from "./permissions/permissions.module";
import { FilesModule } from "./files/files.module";
import { DevModule } from "./dev/dev.module";

// 开发导航页只在非生产注册；main.ts 已先加载 .env，这里能拿到 NODE_ENV
const isProduction = process.env.NODE_ENV === "production";

@Module({
  imports: [
    LoggingModule,
    LogsModule,
    AuditModule,
    AppConfigModule,
    PrismaModule,
    RedisModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    FilesModule,
    ...(isProduction ? [] : [DevModule]),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
})
export class AppModule {}
