import type { Metadata } from "next";
import { MemberShell } from "@/components/member/MemberShell";

export const metadata: Metadata = {
  title: "Account",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MemberShell>{children}</MemberShell>;
}
