-- Which activity a piece comes from, where an album belongs and which artist a
-- name refers to. Only adds: nothing existing is removed or rewritten.
CREATE TYPE "ActivityType" AS ENUM ('GROUP', 'UNIT', 'SOLO');

ALTER TABLE "CollectionItem" ADD COLUMN "activity" "ActivityType" NOT NULL DEFAULT 'GROUP';
ALTER TABLE "WishlistItem" ADD COLUMN "activity" "ActivityType" NOT NULL DEFAULT 'GROUP';
ALTER TABLE "Group" ADD COLUMN "mbid" UUID, ADD COLUMN "isSoloist" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Member" ADD COLUMN "mbid" UUID;
ALTER TABLE "Era" ADD COLUMN "memberId" UUID;

-- An item filed under a unit name was unit activity.
UPDATE "CollectionItem" SET "activity" = 'UNIT' WHERE "unitName" IS NOT NULL;

ALTER TABLE "Era" ADD CONSTRAINT "Era_memberId_fkey"
  FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A solo release must belong to a member of the same group.
CREATE FUNCTION check_era_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."memberId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Member" WHERE id = NEW."memberId" AND "groupId" = NEW."groupId") THEN
    RAISE EXCEPTION 'member does not belong to group' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER era_member_match BEFORE INSERT OR UPDATE ON "Era"
  FOR EACH ROW EXECUTE FUNCTION check_era_member();
