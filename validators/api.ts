
import { z } from "zod";

// NOTE: Turbopack dev เคยเสิร์ฟโมดูลนี้เวอร์ชันเก่า (ไม่มี studentImportSchema)
// คอมเมนต์บรรทัดนี้ไว้บังคับ re-transform — ลบได้เมื่อ dev server รีสตาร์ตแล้ว
const studentImportRowSchema = z
  .object({
    line: z.number().int().positive(),
    studentId: z.string().trim().min(1).max(40),
    titlePrefix: z.string().trim().max(40).optional().or(z.literal("")),
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    employeeCode: z.string().trim().min(1).max(40),
    branchName: z.string().trim().min(1).max(120),
    programLevel: z.string().trim().min(1).max(40),
    yearLevel: z.coerce.number().int().min(1).max(3),
    section: z.string().trim().min(1).max(40),
    academicYear: z.coerce.number().int().min(2000).max(2700),
    semester: z.coerce.number().int().min(1).max(2),
  })
  .strict();

export const studentImportSchema = z
  .object({
    rows: z.array(studentImportRowSchema).min(1).max(500),
  })
  .strict()
  .superRefine(({ rows }, context) => {
    const seenIdentifiers = new Map<string, number>();

    rows.forEach((row, index) => {
      for (const [field, value] of [
        ["studentId", row.studentId],
        ["employeeCode", row.employeeCode],
      ] as const) {
        const previousLine = seenIdentifiers.get(value);
        if (previousLine !== undefined) {
          context.addIssue({
            code: "custom",
            path: ["rows", index, field],
            message: `รหัสซ้ำกับแถวที่ ${previousLine}`,
          });
        } else {
          seenIdentifiers.set(value, row.line);
        }
      }
    });
  });

export type StudentImportRow = z.infer<typeof studentImportRowSchema>;

// ============================================
// 2. Login Schema
// ============================================

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(128),
});

// ============================================
// 3. Money Amount Schema
// ============================================

export const moneyAmountSchema = z
  .string()
  .regex(/^\d{1,8}(\.\d{1,2})?$/)
  .refine((value) => {
    const [whole, fraction = ""] = value.split(".");

    const amountInSatang =
      BigInt(whole) * BigInt(100) +
      BigInt(fraction.padEnd(2, "0"));

    return amountInSatang <= BigInt("9999999999");
  }, "Amount is too large");

// ============================================
// 4. Attendance Fields Schema
// ============================================

export const attendanceFieldsSchema = z
  .object({
    // เงินสด / TrueMoney แยกกัน — เว้นว่างได้ แต่ต้องกรอกอย่างน้อยหนึ่งช่อง
    // ช่องที่เว้นว่าง = ไม่บันทึกแถวนั้น (สูตรรายวันถือเป็น 0)
    cashAmount: moneyAmountSchema.optional(),
    truemoneyAmount: moneyAmountSchema.optional(),

    note: z
      .string()
      .trim()
      .max(1000)
      .optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (!value.cashAmount && !value.truemoneyAmount) {
      context.addIssue({
        code: "custom",
        path: ["cashAmount"],
        message: "กรุณากรอกเงินสดหรือ TrueMoney อย่างน้อยหนึ่งช่อง",
      });
    }
  });

export const checkOutMoodSchema = z.enum(["GOOD", "NEUTRAL", "NOT_GOOD"]);

// ============================================
// 5. ID Schema
// ============================================

export const idSchema = z.string().uuid();

// ============================================
// 6. Admin Users Query Schema
// ============================================

export const adminUsersQuerySchema = z.object({
  academicTermId: z.string().uuid().optional(),
  enrollmentView: z.enum(["CURRENT_TERM", "NO_ENROLLMENT"]).optional(),
  role: z.enum(["STUDENT", "ADMIN"]).optional(),

  shopCode: z
    .string()
    .trim()
    .max(40)
    .optional(),

  gradeLevel: z.coerce
    .number()
    .int()
    .min(1)
    .max(20)
    .optional(),

  section: z.string().trim().max(20).optional(),

  q: z
    .string()
    .trim()
    .max(100)
    .optional(),
}).superRefine((query, context) => {
  if (query.enrollmentView === "NO_ENROLLMENT" && !query.academicTermId) {
    context.addIssue({
      code: "custom",
      path: ["academicTermId"],
      message: "A term is required to find students without enrollment",
    });
  }
  if (
    query.enrollmentView === "NO_ENROLLMENT" &&
    (query.role === "ADMIN" ||
      query.shopCode !== undefined ||
      query.gradeLevel !== undefined ||
      query.section !== undefined)
  ) {
    context.addIssue({
      code: "custom",
      path: ["enrollmentView"],
      message: "Enrollment-free student view cannot be combined with term class filters",
    });
  }
});

// ============================================
// 7. Admin Attendance Query Schema
// ============================================

export const adminAttendanceQuerySchema = z.object({
  academicTermId: z.string().uuid().optional(),
  date: z.string().date().optional(),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),

  status: z
    .enum(["checked-in", "checked-out"])
    .optional(),

  sort: z.enum(["asc", "desc"]).optional(),

  shopCode: z
    .string()
    .trim()
    .max(40)
    .optional(),

  gradeLevel: z.coerce.number().int().min(1).max(20).optional(),
  section: z.string().trim().max(20).optional(),

  q: z
    .string()
    .trim()
    .max(100)
    .optional(),
}).superRefine((value, context) => {
  if (Boolean(value.startDate) !== Boolean(value.endDate)) {
    context.addIssue({ code: "custom", path: [value.startDate ? "endDate" : "startDate"], message: "กรุณาระบุวันเริ่มต้นและวันสิ้นสุด" });
  }
  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    context.addIssue({ code: "custom", path: ["endDate"], message: "วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น" });
  }
});

// ============================================
// 8. Admin Leaves Query Schema
// ============================================

export const adminLeavesQuerySchema = z.object({
  academicTermId: z.string().uuid().optional(),
  type: z
    .enum(["HOLIDAY", "SICK", "PERSONAL"])
    .optional(),

  month: z.coerce
    .number()
    .int()
    .min(1)
    .max(12)
    .optional(),

  year: z.coerce
    .number()
    .int()
    .min(2000)
    .max(2200)
    .optional(),

  userId: idSchema.optional(),

  shopCode: z
    .string()
    .trim()
    .max(40)
    .optional(),

  gradeLevel: z.coerce.number().int().min(1).max(20).optional(),
  section: z.string().trim().max(20).optional(),
  q: z.string().trim().max(100).optional(),
});

// ============================================
// 9. Role Change Schema
// ============================================

export const roleChangeSchema = z.object({
  role: z.enum(["ADMIN", "STUDENT"]),
});

// ============================================
// 10. Leave Schema
// ============================================

export const leaveSchema = z
  .object({
    leaveType: z
      .enum(["HOLIDAY", "SICK", "PERSONAL"])
      .optional(),

    type: z
      .enum(["HOLIDAY", "SICK", "PERSONAL"])
      .optional(),

    startDate: z.string().date(),
    endDate: z.string().date(),

    reason: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .nullable(),
  })
  .refine(
    (value) => value.startDate <= value.endDate,
    {
      path: ["endDate"],
      message: "endDate must not precede startDate",
    },
  )
  .refine(
    (value) => value.leaveType || value.type,
    {
      path: ["leaveType"],
      message: "leaveType is required",
    },
  );

// ============================================
// 11. Profile Schema
// ============================================

export const profileSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional(),

    lastName: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional(),

  })
  .strict();

// ============================================
// 12. Admin User Schema
// ============================================

export const userAdminSchema = profileSchema
  .extend({
    enrollment: z.object({
      branchName: z.string().trim().min(1).max(120),
      programLevel: z.string().trim().min(1).max(40),
      yearLevel: z.number().int().min(1).max(3),
      section: z.string().trim().min(1).max(40),
      academicYear: z.number().int().min(2000).max(2700),
      semester: z.number().int().min(1).max(2),
    }).optional(),
    employeeCode: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional(),

    studentId: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional(),

    isActive: z.boolean().optional(),

    role: z
      .enum(["ADMIN", "STUDENT"])
      .optional(),
  })
  .strict();

// ============================================
// 13. Pagination Helper
// ============================================

export function pagination(search: URLSearchParams) {
  const paginationSchema = z.object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .default(1),

    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),
  });

  const { page, pageSize } = paginationSchema.parse({
    page: search.get("page") ?? undefined,
    pageSize: search.get("pageSize") ?? undefined,
  });

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
  };
}

// ============================================
// 15. Admin Create-User Schema (POST /api/admin/users)
// ============================================

export const userCreateSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    studentId: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .nullable()
      .optional(),
    employeeCode: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .nullable()
      .optional(),
    branchName: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .nullable()
      .optional(),
    programLevel: z.string().trim().min(1).max(40).nullable().optional(),
    yearLevel: z.number().int().min(1).max(3).nullable().optional(),
    section: z.string().trim().min(1).max(40).nullable().optional(),
    academicYear: z.number().int().min(2000).max(2700).nullable().optional(),
    semester: z.number().int().min(1).max(2).nullable().optional(),
    role: z.enum(["ADMIN", "STUDENT"]).default("STUDENT"),
    isActive: z.boolean().default(true),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.role === "STUDENT") {
      if (!value.studentId) {
        context.addIssue({
          code: "custom",
          path: ["studentId"],
          message: "studentId is required for STUDENT",
        });
      }
      if (!value.employeeCode) {
        context.addIssue({
          code: "custom",
          path: ["employeeCode"],
          message: "employeeCode is required for STUDENT",
        });
      }
      for (const field of ["branchName", "programLevel", "yearLevel", "section", "academicYear", "semester"] as const) {
        if (value[field] == null) {
          context.addIssue({
            code: "custom",
            path: [field],
            message: `${field} is required for STUDENT`,
          });
        }
      }
    }
    if (!value.studentId && !value.employeeCode) {
      context.addIssue({
        code: "custom",
        path: ["employeeCode"],
        message: "studentId หรือ employeeCode อย่างน้อยหนึ่งอย่างต้องมีค่า",
      });
    }
  });

export type UserCreateInput = z.infer<typeof userCreateSchema>;

// ============================================
// 14. Month / Year Helper
// ============================================

export function monthYear(search: URLSearchParams) {
  const now = new Date();

  const currentMonth = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Bangkok",
    month: "numeric",
  }).format(now);

  const currentYear = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
  }).format(now);

  const monthYearSchema = z.object({
    month: z.coerce
      .number()
      .int()
      .min(1)
      .max(12),

    year: z.coerce
      .number()
      .int()
      .min(2000)
      .max(2200),
  });

  return monthYearSchema.parse({
    month: search.get("month") ?? currentMonth,
    year: search.get("year") ?? currentYear,
  });
}

// ============================================
// 15 . Change Password Validators
// ============================================
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(15, "รหัสผ่านใหม่ต้องมีอย่างน้อย 15 ตัวอักษร")
    .max(128),
  sessionAction: z.enum(["KEEP_CURRENT", "REVOKE_ALL"]).default("KEEP_CURRENT"),
}).refine((value) => value.currentPassword !== value.newPassword, {
  path: ["newPassword"],
  message: "รหัสผ่านใหม่ต้องต่างจากรหัสผ่านปัจจุบัน",
});

// craete tearm validtor
export const academicTermCreateSchema = z
  .object({
    academicYear: z.coerce.number().int().min(2500).max(2700),
    semester: z.number().int().min(1).max(2),  })
  .strict();

export const academicTermDateRangeSchema = z
  .object({
    startDate: z.string().date().nullable(),
    endDate: z.string().date().nullable(),
  })
  .strict()
  .superRefine(({ startDate, endDate }, context) => {
    if ((startDate === null) !== (endDate === null)) {
      context.addIssue({
        code: "custom",
        path: [startDate === null ? "startDate" : "endDate"],
        message: "Both term dates must be set or cleared together",
      });
    } else if (startDate && endDate && startDate > endDate) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endDate must not precede startDate",
      });
    }
  });

export const academicTermUpdateSchema = z.union([
  academicTermDateRangeSchema,
  z.object({ isActive: z.literal(false) }).strict(),
]);

// create enrollment transfer validator
export const enrollmentTransferSchema = z
  .object({
    sourceAcademicTermId: z.string().uuid(),
    userIds: z.array(z.string().uuid()).min(1).max(500),
    studentOverrides: z.array(
      z.object({
        userId: z.string().uuid(),
        yearLevel: z.number().int().min(1).max(3),
        section: z.string().trim().min(1).max(40),
      }).strict(),
    ).max(500).optional(),
  })
  .strict()
  .superRefine(({ userIds, studentOverrides }, context) => {
    if (new Set(userIds).size !== userIds.length) {
      context.addIssue({
        code: "custom",
        path: ["userIds"],
        message: "Student IDs must be unique",
      });
    }

    const selectedIds = new Set(userIds);
    const overrideIds = new Set<string>();
    for (const [index, override] of (studentOverrides ?? []).entries()) {
      if (overrideIds.has(override.userId)) {
        context.addIssue({
          code: "custom",
          path: ["studentOverrides", index, "userId"],
          message: "Student overrides must be unique",
        });
      }
      if (!selectedIds.has(override.userId)) {
        context.addIssue({
          code: "custom",
          path: ["studentOverrides", index, "userId"],
          message: "Overrides must belong to selected students",
        });
      }
      overrideIds.add(override.userId);
    }
  });
