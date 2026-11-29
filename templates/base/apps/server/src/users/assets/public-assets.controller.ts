import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  StreamableFile,
} from "@nestjs/common";
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import type { Response } from "express";
import { Public } from "@nestjs/authentication";
import { API_ROUTES, asRoute } from "../../shared";
import { SkipRateLimit } from "../../common/decorators/rate-limit.decorator";
import {
  AssetSignatureQueryDto,
  isUserAssetKind,
} from "./dto/user-asset.dto";
import { UserAssetsService } from "./user-assets.service";

/**
 * 用户图片的受控读取端点（公开路由 + 签名校验）。
 *
 * 不是静态目录：只返回图片、只按随机用户 id + 类型读取，URL 由后端签名并限时，
 * 换图后旧 URL 失效；响应强制 inline + nosniff，并允许浏览器私有缓存。
 */
@ApiTags("assets")
@Controller(asRoute(API_ROUTES.assets))
export class PublicAssetsController {
  constructor(private readonly assets: UserAssetsService) {}

  @ApiOperation({ summary: "读取用户头像 / 背景图（需签名 URL）" })
  @ApiOkResponse({ description: "图片二进制内容" })
  @ApiNotFoundResponse({ description: "资产不存在或签名失效" })
  @Get("users/:userId/:kind")
  @Public()
  @SkipRateLimit()
  async get(
    @Param("userId", ParseUUIDPipe) userId: string,
    @Param("kind") kind: string,
    @Query() query: AssetSignatureQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    if (!isUserAssetKind(kind)) {
      throw new BadRequestException("不支持的图片类型");
    }

    const asset = await this.assets.read(userId, kind, query);
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("Content-Length", asset.buffer.length);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=86400, immutable");
    res.setHeader("ETag", `"${asset.version}"`);
    return new StreamableFile(asset.buffer);
  }
}
