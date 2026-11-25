import type { Metadata } from "next";
import { ShelfBuilder } from "@/features/shelves/components/shelf-builder";

export const metadata: Metadata = { title: "Shelf Builder" };

export default function ShelfBuilderPage() {
  return <ShelfBuilder />;
}
