import { v } from "convex/values";

export const supportedLocaleValidator = v.union(v.literal("en-GB"), v.literal("sv"));
