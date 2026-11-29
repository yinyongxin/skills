import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { FilesController } from "./files.controller";
import { FilesService } from "./files.service";
import { FilesRepository } from "./repositories/files.repository";
import { UploadModule } from "./upload/upload.module";

/** 文件库（/files）：元数据 + 内容存储 */
@Module({
  imports: [AuthModule, UploadModule],
  controllers: [FilesController],
  providers: [FilesService, FilesRepository],
  exports: [FilesService],
})
export class FilesModule {}
