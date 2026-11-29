import { Module } from "@nestjs/common";
import { FileStorageModule } from "../storage/storage.module";
import { UploadService } from "./upload.service";

/** 统一上传流水线；租户文件、用户头像 / 背景以及后续业务资产共用 */
@Module({
  imports: [FileStorageModule],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
