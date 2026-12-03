// Auth.js v5: the catch-all route re-exports the handlers from the auth config.
import { handlers } from "@/lib/auth";

export const GET = handlers.GET;
export const POST = handlers.POST;