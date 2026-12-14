import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    NODE_ENV: v.optional(v.string()),
    SITE_URL: v.optional(v.string()),
    VERCEL_ENV: v.optional(v.union(v.literal("production"), v.literal("preview"))),
  },
});

export default app;
