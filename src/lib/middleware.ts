import { createMiddleware } from "@tanstack/react-start";
import { getSupabaseClient } from "./db";

export const authMiddleware = createMiddleware().server(async ({ next, request }) => {
  const cookieHeader = request.headers.get("Cookie") || "";
  const tokenMatch = cookieHeader.match(/sb-access-token=([^;]+)/);
  const token = tokenMatch ? tokenMatch[1] : null;
  
  let userId: string | null = null;
  if (token) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) {
        userId = user.id;
      }
    }
  }

  // If SQLite fallback is active (Supabase keys are missing), use dev fallback
  if (!userId && !(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY)) {
    userId = "dev_user";
  }
  
  if (!userId) {
    // Return unauthorized context so routes and handlers can respond accordingly
    return next({
      context: {
        userId: null
      }
    });
  }
  
  return next({
    context: {
      userId
    }
  });
});
