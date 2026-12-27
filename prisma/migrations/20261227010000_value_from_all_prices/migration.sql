-- Valuation counts every price: sold, and still on sale. A listing that was sold
-- or removed is left out; a sold one already counts through its sale.
-- Only the function changes. No data is touched.
CREATE OR REPLACE FUNCTION item_valuation(p_user uuid, p_as_of date)
RETURNS TABLE (item_id uuid, value_idr numeric, confidence text, sample_size int, newest_sale date)
LANGUAGE sql STABLE AS $$
  -- One listing per link, its latest sighting. Every sale counts.
  WITH latest AS (
    SELECT DISTINCT ON (o."itemId", o.type, CASE WHEN o.type = 'LISTING' THEN coalesce(o."listingUrl", o.id::text) ELSE o.id::text END)
           o."itemId" AS item_id, o.type, o.status, o."priceIdr" AS price, o."observedOn" AS day
    FROM "MarketObservation" o
    JOIN "CollectionItem" i ON i.id = o."itemId"
    WHERE i."userId" = p_user AND i."deletedAt" IS NULL
      AND o."voidedAt" IS NULL
      AND o."observedOn" BETWEEN p_as_of - 180 AND p_as_of
    ORDER BY o."itemId", o.type, CASE WHEN o.type = 'LISTING' THEN coalesce(o."listingUrl", o.id::text) ELSE o.id::text END,
             o."observedOn" DESC, o."createdAt" DESC
  ), prices AS (
    SELECT item_id, price, day, day >= p_as_of - 90 AS recent
    FROM latest WHERE type = 'SALE' OR status = 'ACTIVE'
  ), chosen AS (
    -- Use the last 90 days if it has any price, otherwise days 91 to 180.
    SELECT * FROM (SELECT p.*, bool_or(recent) OVER (PARTITION BY p.item_id) AS has_recent FROM prices p) x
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
