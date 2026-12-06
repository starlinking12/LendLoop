/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as lib_admin from "../lib/admin.js";
import type * as lib_auth from "../lib/auth.js";
import type * as users from "../users.js";
import type * as tools from "../tools.js";
import type * as borrowRequests from "../borrowRequests.js";
import type * as admin from "../admin.js";
import type * as lib_domain from "../lib/domain.js";
import type * as automation from "../automation.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "lib/admin": typeof lib_admin;
  "lib/auth": typeof lib_auth;
  users: typeof users;
  tools: typeof tools;
  borrowRequests: typeof borrowRequests;
  admin: typeof admin;
  "lib/domain": typeof lib_domain;
  automation: typeof automation;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
