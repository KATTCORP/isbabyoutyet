import { v } from "convex/values";

export const supportedLocaleValidator = v.union(v.literal("sv"), v.literal("en"));
