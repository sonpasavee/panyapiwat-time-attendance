CREATE TYPE "CheckOutMood" AS ENUM ('GOOD', 'NEUTRAL', 'NOT_GOOD');

ALTER TABLE "Attendance"
ADD COLUMN "checkOutMood" "CheckOutMood";
