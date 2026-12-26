-- Wishlist photos get the same roles as collection photos.
ALTER TABLE "WishlistImage" ADD COLUMN "role" "ImageRole" NOT NULL DEFAULT 'ADDITIONAL';

-- Existing photos: the oldest of a photocard wish becomes the front and the next
-- the back; for anything else the oldest becomes the main photo. None are removed.
UPDATE "WishlistImage" img
SET "role" = (CASE
  WHEN ranked.slug = 'photocard' AND ranked.position = 1 THEN 'FRONT'
  WHEN ranked.slug = 'photocard' AND ranked.position = 2 THEN 'BACK'
  WHEN ranked.slug <> 'photocard' AND ranked.position = 1 THEN 'MAIN'
  ELSE 'ADDITIONAL'
END)::"ImageRole"
FROM (
  SELECT i.id, c.slug,
         row_number() OVER (PARTITION BY i."wishlistId" ORDER BY i."createdAt", i.id) AS position
  FROM "WishlistImage" i
  JOIN "WishlistItem" w ON w.id = i."wishlistId"
  JOIN "Category" c ON c.id = w."categoryId"
) ranked
WHERE ranked.id = img.id;

CREATE UNIQUE INDEX wishlist_image_single_role ON "WishlistImage" ("wishlistId", role)
  WHERE role <> 'ADDITIONAL';
