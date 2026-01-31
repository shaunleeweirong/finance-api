"use client";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

export default function DashboardPage() {
  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Overview</h1>
      </header>
      <Separator />
      <div className="flex flex-1 flex-col gap-4 p-4">
        <p className="text-muted-foreground">Welcome to your dashboard.</p>
      </div>
    </>
  );
}
