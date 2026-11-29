-- CreateEnum
CREATE TYPE "UserAssetKind" AS ENUM ('avatar', 'background');

-- CreateTable
CREATE TABLE "user_assets" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "UserAssetKind" NOT NULL,
    "storageKey" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(127) NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_assets_storageKey_key" ON "user_assets"("storageKey");

-- CreateIndex
CREATE INDEX "user_assets_userId_idx" ON "user_assets"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_assets_userId_kind_key" ON "user_assets"("userId", "kind");

-- AddForeignKey
ALTER TABLE "user_assets" ADD CONSTRAINT "user_assets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
