import type { Metadata } from "next";
import { DevicesTable } from "@/features/devices/components/devices-table";

export const metadata: Metadata = { title: "Devices" };

export default function DevicesPage() {
  return <DevicesTable />;
}
