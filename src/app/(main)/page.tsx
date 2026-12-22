import { getAllCategories } from "@/lib/data/category";
import Home from "@/components/home/Home";

export default async function HomePage() {
  const categories = await getAllCategories();
  return <Home categories={categories} />;
}
