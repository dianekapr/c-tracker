-- CreateEnum
CREATE TYPE "ImageRole" AS ENUM ('MAIN', 'FRONT', 'BACK', 'ADDITIONAL');

-- CreateEnum
CREATE TYPE "CostKind" AS ENUM ('ITEM', 'SHIPPING', 'OTHER');

-- CreateEnum
CREATE TYPE "FxBasis" AS ENUM ('RATE', 'IDR_PAID');

-- CreateEnum
CREATE TYPE "ObservationType" AS ENUM ('LISTING', 'SALE');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('ACTIVE', 'SOLD', 'REMOVED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ItemCondition" AS ENUM ('MINT', 'NEAR_MINT', 'GOOD', 'FAIR', 'POOR', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "WishlistStatus" AS ENUM ('WANTED', 'SEARCHING', 'ORDERED', 'ACQUIRED', 'DROPPED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nextCatalogNo" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Group" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" UUID NOT NULL,
    "groupId" UUID NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Era" (
    "id" UUID NOT NULL,
    "groupId" UUID NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Era_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionItem" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "catalogNo" INTEGER NOT NULL,
    "categoryId" UUID NOT NULL,
    "groupId" UUID NOT NULL,
    "memberId" UUID,
    "unitName" TEXT,
    "eraId" UUID,
    "name" TEXT NOT NULL,
    "releaseName" TEXT,
    "version" TEXT,
    "itemType" TEXT,
    "condition" "ItemCondition" NOT NULL DEFAULT 'UNSPECIFIED',
    "notes" TEXT,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "deletedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CollectionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionItemImage" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "role" "ImageRole" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionItemImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "purchasedOn" DATE NOT NULL,
    "seller" TEXT,
    "platform" TEXT,
    "notes" TEXT,
    "voidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseCost" (
    "id" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "kind" "CostKind" NOT NULL,
    "label" TEXT,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "fxRate" DECIMAL(18,8) NOT NULL,
    "fxBasis" "FxBasis" NOT NULL,
    "amountIdr" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "PurchaseCost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketObservation" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "type" "ObservationType" NOT NULL,
    "status" "ListingStatus" NOT NULL,
    "price" DECIMAL(18,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "fxRate" DECIMAL(18,8) NOT NULL,
    "fxBasis" "FxBasis" NOT NULL,
    "priceIdr" DECIMAL(18,2) NOT NULL,
    "observedOn" DATE NOT NULL,
    "source" TEXT NOT NULL,
    "listingUrl" TEXT,
    "condition" "ItemCondition" NOT NULL DEFAULT 'UNSPECIFIED',
    "notes" TEXT,
    "voidedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MarketObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WishlistItem" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "groupId" UUID NOT NULL,
    "memberId" UUID,
    "name" TEXT NOT NULL,
    "targetAmount" DECIMAL(18,2),
    "targetCurrency" CHAR(3),
    "targetFxRate" DECIMAL(18,8),
    "targetAmountIdr" DECIMAL(18,2),
    "preferredSeller" TEXT,
    "notes" TEXT,
    "status" "WishlistStatus" NOT NULL DEFAULT 'WANTED',
    "acquiredItemId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WishlistImage" (
    "id" UUID NOT NULL,
    "wishlistId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WishlistImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Group_userId_name_key" ON "Group"("userId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Member_groupId_name_key" ON "Member"("groupId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Member_id_groupId_key" ON "Member"("id", "groupId");

-- CreateIndex
CREATE UNIQUE INDEX "Era_groupId_name_key" ON "Era"("groupId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Era_id_groupId_key" ON "Era"("id", "groupId");

-- CreateIndex
CREATE INDEX "CollectionItem_userId_categoryId_idx" ON "CollectionItem"("userId", "categoryId");

-- CreateIndex
CREATE INDEX "CollectionItem_userId_groupId_memberId_idx" ON "CollectionItem"("userId", "groupId", "memberId");

-- CreateIndex
CREATE INDEX "CollectionItem_userId_createdAt_idx" ON "CollectionItem"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CollectionItem_name_idx" ON "CollectionItem" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "CollectionItem_userId_catalogNo_key" ON "CollectionItem"("userId", "catalogNo");

-- CreateIndex
CREATE UNIQUE INDEX "CollectionItemImage_storageKey_key" ON "CollectionItemImage"("storageKey");

-- CreateIndex
CREATE INDEX "CollectionItemImage_itemId_sortOrder_idx" ON "CollectionItemImage"("itemId", "sortOrder");

-- CreateIndex
CREATE INDEX "Purchase_itemId_purchasedOn_idx" ON "Purchase"("itemId", "purchasedOn");

-- CreateIndex
CREATE INDEX "PurchaseCost_purchaseId_idx" ON "PurchaseCost"("purchaseId");

-- CreateIndex
CREATE INDEX "MarketObservation_itemId_type_observedOn_idx" ON "MarketObservation"("itemId", "type", "observedOn");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistItem_acquiredItemId_key" ON "WishlistItem"("acquiredItemId");

-- CreateIndex
CREATE INDEX "WishlistItem_userId_status_idx" ON "WishlistItem"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistImage_storageKey_key" ON "WishlistImage"("storageKey");

-- CreateIndex
CREATE INDEX "WishlistImage_wishlistId_idx" ON "WishlistImage"("wishlistId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Group" ADD CONSTRAINT "Group_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Era" ADD CONSTRAINT "Era_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_eraId_fkey" FOREIGN KEY ("eraId") REFERENCES "Era"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionItemImage" ADD CONSTRAINT "CollectionItemImage_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CollectionItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CollectionItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseCost" ADD CONSTRAINT "PurchaseCost_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CollectionItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_acquiredItemId_fkey" FOREIGN KEY ("acquiredItemId") REFERENCES "CollectionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistImage" ADD CONSTRAINT "WishlistImage_wishlistId_fkey" FOREIGN KEY ("wishlistId") REFERENCES "WishlistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written rules Prisma cannot express.

-- The group must belong to the record's owner; a member or era to that group.
-- Triggers, because Prisma would drop extra foreign keys it does not know about.
CREATE FUNCTION check_group_match() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "Group" WHERE id = NEW."groupId" AND "userId" = NEW."userId") THEN
    RAISE EXCEPTION 'group does not belong to user' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."memberId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Member" WHERE id = NEW."memberId" AND "groupId" = NEW."groupId") THEN
    RAISE EXCEPTION 'member does not belong to group' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_TABLE_NAME = 'CollectionItem' THEN
    IF NEW."eraId" IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM "Era" WHERE id = NEW."eraId" AND "groupId" = NEW."groupId") THEN
      RAISE EXCEPTION 'era does not belong to group' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER item_group_match BEFORE INSERT OR UPDATE ON "CollectionItem"
  FOR EACH ROW EXECUTE FUNCTION check_group_match();
CREATE TRIGGER wishlist_group_match BEFORE INSERT OR UPDATE ON "WishlistItem"
  FOR EACH ROW EXECUTE FUNCTION check_group_match();

-- One MAIN, FRONT and BACK image per item; one ITEM price line per purchase.
CREATE UNIQUE INDEX item_image_single_role ON "CollectionItemImage" ("itemId", role)
  WHERE role <> 'ADDITIONAL';
CREATE UNIQUE INDEX purchase_single_item_cost ON "PurchaseCost" ("purchaseId")
  WHERE kind = 'ITEM';

-- Money and exchange-rate consistency.
ALTER TABLE "PurchaseCost" ADD CONSTRAINT cost_money CHECK (
  amount >= 0 AND "fxRate" > 0 AND "amountIdr" >= 0
  AND currency ~ '^[A-Z]{3}$'
  AND (currency <> 'IDR' OR ("fxRate" = 1 AND "amountIdr" = amount))
  AND ("fxBasis" <> 'RATE' OR "amountIdr" = round(amount * "fxRate", 2)));
ALTER TABLE "MarketObservation" ADD CONSTRAINT observation_money CHECK (
  price > 0 AND "fxRate" > 0 AND "priceIdr" >= 0
  AND currency ~ '^[A-Z]{3}$'
  AND (currency <> 'IDR' OR ("fxRate" = 1 AND "priceIdr" = price))
  AND ("fxBasis" <> 'RATE' OR "priceIdr" = round(price * "fxRate", 2)));
ALTER TABLE "MarketObservation" ADD CONSTRAINT sale_is_sold CHECK (
  type <> 'SALE' OR status = 'SOLD');
ALTER TABLE "WishlistItem" ADD CONSTRAINT target_all_or_none CHECK (
  num_nulls("targetAmount", "targetCurrency", "targetFxRate", "targetAmountIdr") IN (0, 4));

-- Valuation uses completed sales only. Asking prices never enter this function.
CREATE FUNCTION item_valuation(p_user uuid, p_as_of date)
RETURNS TABLE (item_id uuid, value_idr numeric, confidence text, sample_size int, newest_sale date)
LANGUAGE sql STABLE AS $$
  WITH sales AS (
    SELECT o."itemId" AS item_id, o."priceIdr" AS price, o."observedOn" AS day,
           o."observedOn" >= p_as_of - 90 AS recent
    FROM "MarketObservation" o
    JOIN "CollectionItem" i ON i.id = o."itemId"
    WHERE i."userId" = p_user AND i."deletedAt" IS NULL
      AND o.type = 'SALE' AND o."voidedAt" IS NULL
      AND o."observedOn" BETWEEN p_as_of - 180 AND p_as_of
  ), chosen AS (
    -- Use the last 90 days if it has any sale, otherwise days 91 to 180.
    SELECT * FROM (SELECT s.*, bool_or(recent) OVER (PARTITION BY s.item_id) AS has_recent FROM sales s) x
    WHERE recent = has_recent
  )
  SELECT c.item_id,
         round((percentile_cont(0.5) WITHIN GROUP (ORDER BY c.price))::numeric, 2),
         CASE WHEN NOT bool_or(c.has_recent) THEN 'STALE'
              WHEN count(*) >= 3 THEN 'GOOD' ELSE 'LOW' END,
         count(*)::int,
         max(c.day)
  FROM chosen c GROUP BY c.item_id
$$;

ALTER TABLE "User" ADD CONSTRAINT email_lowercase CHECK (email = lower(email));

-- Reference data needed in every environment.
INSERT INTO "Category" (id, slug, name) VALUES
  (gen_random_uuid(), 'photocard', 'Photocard'),
  (gen_random_uuid(), 'album', 'Album'),
  (gen_random_uuid(), 'photobook', 'Photobook'),
  (gen_random_uuid(), 'merchandise', 'Official merchandise'),
  (gen_random_uuid(), 'doll', 'Doll or plushie'),
  (gen_random_uuid(), 'other', 'Other');
