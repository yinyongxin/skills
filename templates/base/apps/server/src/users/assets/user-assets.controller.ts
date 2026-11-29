import {
  BadRequestException,
  Controller,
  Delete,
  HttpCode,
  Param,
  Put,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { CurrentUser } from "@nestjs/authentication";
import { Can } from "@nestjs/authorization";
import { FileInterceptor } from "@nestjs/platform-node";
import { API_ROUTES, asRoute } from "../../shared";
import { Audit } from "../../audit/audit.decorator";
import type { UploadFile } from "../../files/files.types";
import { ErrorResponseDto } from "../../dto/error-response.dto";
import {
  isUserAssetKind,
  UserAssetResponseDto,
} from "./dto/user-asset.dto";
import { UserAssetsService } from "./user-assets.service";

/** 与 Service 的默认上限保持一致；Service 会按头像 / 背景再细分 */
const MAX_UPLOAD_BYTES =
  Number(process.env.ASSETS_BACKGROUND_MAX_SIZE_MB ?? 8) * 1024 * 1024;

/**
 * 当前用户的头像 / 个人背景（`/me/assets/:kind`）。
 *
 * 上传即替换，删除恢复默认；读取走 `PublicAssetsController` 的签名 URL。
 */
@ApiTags("me")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@Controller(asRoute(`${API_ROUTES.me}${API_ROUTES.meAssets}`))
export class MeAssetsController {
  constructor(private readonly assets: UserAssetsService) {}

  @ApiOperation({ summary: "上传 / 替换头像或背景图（multipart，字段名 file）" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file"],
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @ApiOkResponse({ type: UserAssetResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiPayloadTooLargeResponse({ type: ErrorResponseDto })
  @Put(":kind")
  @Can.Anyone()
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
      defParamCharset: "utf8",
    }),
  )
  @Audit({
    action: "user.asset.update",
    resource: "user",
    resourceId: (_data, req) => req.user?.id ?? null,
  })
  replace(
    @CurrentUser("id") userId: string,
    @Param("kind") kind: string,
    @UploadedFile() file: UploadFile | undefined,
  ): Promise<UserAssetResponseDto> {
    if (!isUserAssetKind(kind)) {
      throw new BadRequestException("不支持的图片类型");
    }
    return this.assets.replace(userId, kind, file);
  }

  @ApiOperation({ summary: "删除头像或背景图，恢复默认" })
  @ApiNoContentResponse()
  @HttpCode(204)
  @Delete(":kind")
  @Can.Anyone()
  @Audit({
    action: "user.asset.delete",
    resource: "user",
    recordResult: false,
    resourceId: (_data, req) => req.user?.id ?? null,
  })
  async remove(
    @CurrentUser("id") userId: string,
    @Param("kind") kind: string,
  ): Promise<void> {
    if (!isUserAssetKind(kind)) {
      throw new BadRequestException("不支持的图片类型");
    }
    await this.assets.remove(userId, kind);
  }
}
