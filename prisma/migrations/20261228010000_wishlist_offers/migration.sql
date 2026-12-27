-- Offers seen for a wish, to compare before buying. Gone with the wish.
CREATE TABLE "WishlistOffer" (
  "id" UUID NOT NULL,
  "wishlistItemId" UUID NOT NULL,
  "price" DECIMAL(18,2) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "fxRate" DECIMAL(18,8) NOT NULL,
  "fxBasis" "FxBasis" NOT NULL,
  "priceIdr" DECIMAL(18,2) NOT NULL,
  "shippingIdr" DECIMAL(18,2),
  "source" TEXT NOT NULL,
  "listingUrl" TEXT,
  "condition" "ItemCondition" NOT NULL DEFAULT 'UNSPECIFIED',
  "notes" TEXT,
  "gone" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "WishlistOffer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT offer_money CHECK (
    price > 0 AND "fxRate" > 0 AND "priceIdr" >= 0 AND ("shippingIdr" IS NULL OR "shippingIdr" >= 0)
    AND currency ~ '^[A-Z]{3}$'
    AND (currency <> 'IDR' OR ("fxRate" = 1 AND "priceIdr" = price)))
);

CREATE INDEX "WishlistOffer_wishlistItemId_idx" ON "WishlistOffer"("wishlistItemId");

ALTER TABLE "WishlistOffer" ADD CONSTRAINT "WishlistOffer_wishlistItemId_fkey"
  FOREIGN KEY ("wishlistItemId") REFERENCES "WishlistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
