import { redirect } from "next/navigation";

// The proxy routes "/" to /dashboard or /login; this is a fallback.
export default function Home() {
  redirect("/dashboard");
}
