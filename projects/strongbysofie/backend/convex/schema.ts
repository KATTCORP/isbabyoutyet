import { defineSchema } from "convex/server";

// Bookings arrive with the Swish integration. Courses are not stored here:
// they live in `src/courses.ts` and change with a deploy.
export default defineSchema({});
