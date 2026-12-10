import { MemberShell } from "@/components/member/MemberShell";

export default function KitchenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MemberShell>{children}</MemberShell>;
}
