import type { NextRequest } from "next/server";

/**
 * Shared signature for HTTP controller functions.
 * Route handlers may forward the request alone or request plus a typed context.
 */
export type Controller<Args extends unknown[] = []> = (
  ...args: Args
) => Response | Promise<Response>;

/**
 * Next.js dynamic route params are asynchronous in the installed version.
 */
export type RouteParams<Params extends Record<string, string>> = {
  params: Promise<Params>;
};

export type RequestController = Controller<[request: NextRequest]>;

export type RequestWithParamsController<
  Params extends Record<string, string>,
> = Controller<[request: NextRequest, context: RouteParams<Params>]>;
