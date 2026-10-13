import { NextResponse, after, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deliverAccountIdEmail } from "@/lib/account";
import { safeNext } from "@/lib/auth";
import { publicOrigin } from "@/lib/request-origin";

/** OAuth (Google, GitHub, Microsoft…) and PKCE email links land here with ?code=. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = publicOrigin(request);
  const next = safeNext(searchParams.get("next"));

  const providerError = searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(providerError)}`);
  }

  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const userId = data.user.id;
      // First sign-in with any provider → Account ID email (idempotent, sent once).
      after(() => deliverAccountIdEmail(userId, "welcome"));
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=link_invalid`);
}
