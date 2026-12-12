-- AlterTable
ALTER TABLE "AcademicTerm"
ADD COLUMN "endDate" DATE,
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "startDate" DATE;

-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN "academicTermId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "AcademicTerm_isActive_key" ON "AcademicTerm"("isActive") WHERE ("isActive" = true);

-- CreateIndex
CREATE INDEX "Attendance_academicTermId_workDate_idx" ON "Attendance"("academicTermId", "workDate");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_academicTermId_fkey" FOREIGN KEY ("academicTermId") REFERENCES "AcademicTerm"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
