-- The owner's name as TruHost knows it (free text; shown to admins and owners, not cleaners).
ALTER TABLE "Property" ADD COLUMN "ownerName" TEXT;
