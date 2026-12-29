-- Dashboard dropdown and roster filters use role + active status together.
CREATE INDEX "User_role_isActive_idx"
ON "User" ("role", "isActive");
