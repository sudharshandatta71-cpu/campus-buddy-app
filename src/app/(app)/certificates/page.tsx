import type { Metadata } from "next";
import { CertificatesTool } from "@/components/tools/certificates-tool";

export const metadata: Metadata = { title: "Certificates" };

export default function Page() {
  return <CertificatesTool />;
}
