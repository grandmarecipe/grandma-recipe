import { notFound } from "next/navigation";
import { FridgeMealsPanel } from "@/components/admin/FridgeMealsPanel";
import { isFridgeMealsEnabled } from "@/lib/fridge-meals";

export default function AdminFridgeMealsPage() {
  if (!isFridgeMealsEnabled()) {
    notFound();
  }
  return <FridgeMealsPanel />;
}
