import { redirect } from "next/navigation";

/** Boxes are managed from the Shelf Builder; individual boxes live at /boxes/[boxId]. */
export default function BoxesPage() {
  redirect("/shelves");
}
