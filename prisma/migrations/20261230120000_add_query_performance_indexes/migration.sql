-- Query-performance indexes for the Cloudflare Worker request paths.
-- Keep these as regular Prisma migration statements so migrate deploy can
-- apply them consistently. For a very large production database, apply the
-- same statements with CREATE INDEX CONCURRENTLY during a maintenance window.

-- check-in/check-out lookup: userId + latest open shift.
CREATE INDEX "Attendance_open_shift_idx"
ON "Attendance" ("userId", "checkInAt" DESC)
WHERE "checkOutAt" IS NULL;

-- Monthly attendance reports filter by term/date and group by user.
CREATE INDEX "Attendance_term_workDate_userId_idx"
ON "Attendance" ("academicTermId", "workDate", "userId");

-- Admin filters join enrollments by term, branch and class group.
CREATE INDEX "StudentEnrollment_term_branch_class_user_idx"
ON "StudentEnrollment" ("academicTermId", "branchId", "classGroupId", "userId");

-- Leave overlap checks use both ends of the user's date range.
CREATE INDEX "Leave_userId_startDate_endDate_idx"
ON "Leave" ("userId", "startDate", "endDate");

-- Case-insensitive contains searches used by admin filters.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "User_firstName_trgm_idx"
ON "User" USING GIN (lower("firstName") gin_trgm_ops);

CREATE INDEX "User_lastName_trgm_idx"
ON "User" USING GIN (lower("lastName") gin_trgm_ops);

CREATE INDEX "User_studentId_trgm_idx"
ON "User" USING GIN (lower("studentId") gin_trgm_ops);

CREATE INDEX "User_employeeCode_trgm_idx"
ON "User" USING GIN (lower("employeeCode") gin_trgm_ops);
