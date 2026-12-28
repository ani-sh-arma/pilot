/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * This file mirrors the output of `npx convex dev` codegen. It is committed so
 * that typechecking and CI work before a Convex deployment has been connected.
 * Running `npx convex dev` will regenerate it.
 *
 * @module
 */

import { anyApi } from "convex/server";
import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as files from "../files.js";
import type * as folders from "../folders.js";
import type * as shares from "../shares.js";

const fullApi: ApiFromModules<{
  files: typeof files;
  folders: typeof folders;
  shares: typeof shares;
}> = anyApi as any;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
> = anyApi as any;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
> = anyApi as any;
