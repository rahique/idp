import type { Metadata } from "next";
import { BoxBuilder } from "@/features/boxes/components/box-builder";

export const metadata: Metadata = { title: "Box Builder" };

export default function BoxBuilderPage() {
  return <BoxBuilder />;
}
