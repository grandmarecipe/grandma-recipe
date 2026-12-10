import type { Metadata } from "next";
import { FridgeMealsMemberPanel } from "@/components/member/FridgeMealsMemberPanel";

export const metadata: Metadata = {
  title: "Fridge meals",
  description:
    "Member kitchen: upload a fridge photo for Grandma Recipe matches and fresh meal ideas.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function FridgeMealsPage() {
  return (
    <div className="relative overflow-hidden">
      <FridgeMealsMemberPanel />
    </div>
  );
}
