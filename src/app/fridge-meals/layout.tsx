import { MemberShell } from "@/components/member/MemberShell";

export default function FridgeMealsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MemberShell>{children}</MemberShell>;
}
