import { Module } from "@nestjs/common";
import { TenancyCoreModule } from "../tenancy/tenancy-core.module";
import { TenantFilesController } from "./files.controller";
import { FilesService } from "./files.service";
import { FilesRepository } from "./repositories/files.repository";
import { FileStorageModule } from "./storage/storage.module";

/** 租户文件（`/t/:tenantId/files`）：元数据 + 内容存储 */
@Module({
  imports: [TenancyCoreModule, FileStorageModule],
  controllers: [TenantFilesController],
  providers: [FilesService, FilesRepository],
  exports: [FilesService],
})
export class FilesModule {}
