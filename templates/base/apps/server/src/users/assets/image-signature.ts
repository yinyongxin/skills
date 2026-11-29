/** 头像 / 背景允许的图片类型；与 MIME 白名单保持一一对应 */
export const ASSET_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type AssetImageMimeType = (typeof ASSET_IMAGE_MIME_TYPES)[number];

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * 按文件头识别图片类型，不信任客户端声明的 Content-Type。
 * 只在声明类型与实际内容一致时通过，防止把 HTML / SVG 改名成图片上传。
 */
export const detectImageMimeType = (buffer: Buffer): AssetImageMimeType | null => {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
};
