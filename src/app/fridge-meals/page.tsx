import type { Metadata } from "next";
import { FridgeMealsMemberPanel } from "@/components/member/FridgeMealsMemberPanel";

export const metadata: Metadata = {
  title: "Fridge meals",
  description:
    "VIP member kitchen: upload a fridge photo for Grandma Recipe matches and exclusive meal ideas.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function FridgeMealsPage() {
  return (
    <div className="relative overflow-hidden px-4 pb-16 pt-8 sm:pb-20 sm:pt-10">
      <FridgeMealsMemberPanel />
    </div>
  );
}
