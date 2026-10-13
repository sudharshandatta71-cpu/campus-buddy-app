import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except build assets, dev tooling and static files (anything with an extension).
    "/((?!_next/static|_next/image|__nextjs|.*\\.[A-Za-z0-9]{2,5}$).*)",
  ],
};
