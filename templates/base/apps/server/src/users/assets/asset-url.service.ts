import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac, timingSafeEqual } from "node:crypto";
import { API_PREFIX, API_ROUTES } from "../../shared";
import type { UserAssetKind } from "../../generated/prisma/enums";

/**
 * 用户图片资产的短期签名 URL。
 *
 * 文件内容不通过静态目录暴露，但头像 / 背景要被 `<img>` 直接引用，因此签发
 * 只读、限时、绑定用户 + 类型 + 版本的 URL。更换图片后 updatedAt 变化，
 * 旧 URL 立即失效（版本不匹配返回 404）。
 */
@Injectable()
export class AssetUrlService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor(config: ConfigService) {
    this.secret = config.getOrThrow<string>("assets.signingSecret");
    this.ttlSeconds = config.getOrThrow<number>("assets.urlTtlSeconds");
  }

  build(userId: string, kind: UserAssetKind, updatedAt: Date): string {
    const version = updatedAt.getTime().toString(36);
    const exp = Math.floor(Date.now() / 1000) + this.ttlSeconds;
    const sig = this.sign(userId, kind, version, exp);
    const path = `${API_PREFIX}${API_ROUTES.assets}/users/${userId}/${kind}`;
    return `${path}?v=${version}&exp=${exp}&sig=${sig}`;
  }

  /** 校验签名与过期时间；版本比对由调用方结合数据库记录完成 */
  verify(input: {
    userId: string;
    kind: UserAssetKind;
    version: string;
    exp: string;
    sig: string;
  }): boolean {
    const exp = Number(input.exp);
    if (!Number.isInteger(exp) || exp * 1000 <= Date.now()) return false;
    if (!input.version || !input.sig) return false;

    const expected = this.sign(input.userId, input.kind, input.version, exp);
    const actualBuffer = Buffer.from(input.sig);
    const expectedBuffer = Buffer.from(expected);
    if (actualBuffer.length !== expectedBuffer.length) return false;
    return timingSafeEqual(actualBuffer, expectedBuffer);
  }

  private sign(
    userId: string,
    kind: UserAssetKind,
    version: string,
    exp: number,
  ): string {
    return createHmac("sha256", this.secret)
      .update(`${userId}:${kind}:${version}:${exp}`)
      .digest("base64url");
  }
}
