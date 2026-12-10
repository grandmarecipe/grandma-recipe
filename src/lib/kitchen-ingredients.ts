/** Curated play ingredients for Interactive Kitchen. No pork / no alcohol. */

export type KitchenIngredient = {
  id: string;
  name: string;
  emoji: string;
  aliases?: string[];
};

export const KITCHEN_INGREDIENTS: KitchenIngredient[] = [
  { id: "onion", name: "Onion", emoji: "🧅", aliases: ["onions"] },
  { id: "tomato", name: "Tomato", emoji: "🍅", aliases: ["tomatoes"] },
  { id: "garlic", name: "Garlic", emoji: "🧄" },
  { id: "carrot", name: "Carrot", emoji: "🥕", aliases: ["carrots"] },
  { id: "potato", name: "Potato", emoji: "🥔", aliases: ["potatoes"] },
  { id: "pepper", name: "Bell pepper", emoji: "🫑", aliases: ["pepper", "peppers"] },
  { id: "lemon", name: "Lemon", emoji: "🍋" },
  { id: "egg", name: "Egg", emoji: "🥚", aliases: ["eggs"] },
  { id: "chicken", name: "Chicken", emoji: "🍗" },
  { id: "beef", name: "Beef", emoji: "🥩" },
  { id: "fish", name: "Fish", emoji: "🐟" },
  { id: "shrimp", name: "Shrimp", emoji: "🦐" },
  { id: "rice", name: "Rice", emoji: "🍚" },
  { id: "pasta", name: "Pasta", emoji: "🍝" },
  { id: "bread", name: "Bread", emoji: "🍞" },
  { id: "cheese", name: "Cheese", emoji: "🧀" },
  { id: "butter", name: "Butter", emoji: "🧈" },
  { id: "milk", name: "Milk", emoji: "🥛" },
  { id: "herb", name: "Fresh herbs", emoji: "🌿", aliases: ["herbs", "parsley", "cilantro"] },
  { id: "mushroom", name: "Mushroom", emoji: "🍄", aliases: ["mushrooms"] },
  { id: "corn", name: "Corn", emoji: "🌽" },
  { id: "beans", name: "Beans", emoji: "🫘" },
  { id: "spinach", name: "Spinach", emoji: "🥬", aliases: ["greens", "lettuce"] },
  { id: "avocado", name: "Avocado", emoji: "🥑" },
  { id: "olive-oil", name: "Olive oil", emoji: "🫒", aliases: ["oil"] },
  { id: "salt", name: "Salt", emoji: "🧂" },
  { id: "flour", name: "Flour", emoji: "🌾" },
  { id: "honey", name: "Honey", emoji: "🍯" },
  { id: "apple", name: "Apple", emoji: "🍎", aliases: ["apples"] },
  { id: "banana", name: "Banana", emoji: "🍌", aliases: ["bananas"] },
];

export function searchKitchenIngredients(query: string): KitchenIngredient[] {
  const q = query.trim().toLowerCase();
  if (!q) return KITCHEN_INGREDIENTS;
  return KITCHEN_INGREDIENTS.filter((item) => {
    if (item.name.toLowerCase().includes(q)) return true;
    if (item.id.includes(q)) return true;
    return (item.aliases || []).some((alias) => alias.includes(q));
  });
}
