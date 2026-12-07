"use client";

import { RiLogoutBoxRLine } from "@remixicon/react";
import { Avatar } from "@/components/base/avatar/avatar";
import { IconButton } from "@/components/base/buttons/icon-button";
import { APP_NAME } from "@/config/navigation";
import { dataSource } from "@/config/env";
import { useAuth } from "./auth-provider";

/** Top of the sidebar: app name, the signed-in account and sign out. */
export function AccountHeader() {
  const { user, signOut } = useAuth();
  const email = user?.email ?? "";
  const label = dataSource === "device" ? "Local ESP32" : email;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar size="sm" initials={dataSource === "device" ? "L" : (email[0] ?? "?").toUpperCase()} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-medium text-text-primary">{APP_NAME}</span>
        <span className="truncate text-caption-1-regular text-text-tertiary">{label}</span>
      </div>
      {dataSource === "firebase" && (
        <IconButton icon={RiLogoutBoxRLine} size="small" aria-label="Sign out" onClick={() => void signOut()} />
      )}
    </div>
  );
}
