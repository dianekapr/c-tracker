-- DRAFT for review. Appended to the Prisma migrations in Phase 2.
-- pg_trgm must be created before the tables' trigram index.

-- A member or era must belong to the record's group.
-- Triggers, because Prisma would drop extra foreign keys it does not know about.
CREATE FUNCTION check_group_match() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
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
