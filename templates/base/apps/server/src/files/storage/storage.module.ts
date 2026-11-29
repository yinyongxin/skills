import { Module } from "@nestjs/common";
import { FILE_STORAGE } from "./file-storage";
import { LocalFileStorage } from "./local-file.storage";

/** 文件内容存储驱动；租户文件与用户头像 / 背景共用同一实现 */
@Module({
  providers: [{ provide: FILE_STORAGE, useClass: LocalFileStorage }],
  exports: [FILE_STORAGE],
})
export class FileStorageModule {}
