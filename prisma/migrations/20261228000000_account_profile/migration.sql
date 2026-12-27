-- What a person may say about their own account. All optional.
ALTER TABLE "User"
  ADD COLUMN "displayName" TEXT,
  ADD COLUMN "username" TEXT,
  ADD COLUMN "avatarKey" TEXT;

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- Lowercase only, so the unique index ignores case, and no "@", so a sign-in
-- name is never mistaken for an email.
ALTER TABLE "User" ADD CONSTRAINT username_format CHECK (username ~ '^[a-z0-9_.]{3,20}$');
