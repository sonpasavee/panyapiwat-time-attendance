import { handleError, json, requireSameOrigin, ApiError } from "@/lib/api";
import { currentSessionTokenHash, requireUser } from "@/lib/auth";
import {
  changePassword,
  loginUser,
  logoutUser,
} from "@/services/auth.service";
import {
  changePasswordSchema,
  loginSchema,
} from "@/validators/api";
import type { Controller, RequestController } from "@/controllers/controller-types";

export const loginController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);

    const input = loginSchema.parse(await request.json());

    return json({
      user: await loginUser(input.username, input.password),
    });
  } catch (error) {
    return handleError(error);
  }
};

export const logoutController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);
    await logoutUser();
    return json({ success: true });
  } catch (error) {
    return handleError(error);
  }
};

export const changePasswordController: RequestController = async (request) => {
  try {
    requireSameOrigin(request);

    const session = await requireUser();
    const input = changePasswordSchema.parse(await request.json());
    const currentTokenHash = await currentSessionTokenHash();

    const result = await changePassword(
      session.id,
      input.currentPassword,
      input.newPassword,
      input.sessionAction,
      currentTokenHash,
    );
    if (input.sessionAction === "REVOKE_ALL") await logoutUser();

    return json(result);
  } catch (error) {
    return handleError(error);
  }
};

export const registerController: Controller<[]> = async () =>
  handleError(
    new ApiError(
      410,
      "Student self-registration is disabled",
      "REGISTRATION_DISABLED",
    ),
  );
