import type { Metadata } from "next";
import { InteractiveKitchen } from "@/components/member/InteractiveKitchen";

export const metadata: Metadata = {
  title: "Kitchen",
  description:
    "Interactive member kitchen: drag ingredients into the pot and build a mix from what you have.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function KitchenPage() {
  return <InteractiveKitchen />;
}
