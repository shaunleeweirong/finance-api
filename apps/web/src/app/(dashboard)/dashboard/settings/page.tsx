"use client";

import { useRouter } from "next/navigation";
import { LogOut, Trash2, Mail, Crown } from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.push("/");
  }

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Settings</h1>
      </header>
      <Separator />

      <div className="flex flex-1 flex-col gap-6 p-4">
        {/* Profile Section */}
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Your account information and current plan.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="grid gap-2">
              <Label className="text-muted-foreground flex items-center gap-2">
                <Mail className="size-3.5" />
                Email address
              </Label>
              <p className="text-sm font-medium">{user?.email ?? "--"}</p>
            </div>

            <Separator />

            <div className="grid gap-2">
              <Label className="text-muted-foreground flex items-center gap-2">
                <Crown className="size-3.5" />
                Current plan
              </Label>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {user?.plan ?? "free"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Account Section */}
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>
              Manage your account and session.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <div className="flex items-center justify-between">
              <div className="grid gap-1">
                <p className="text-sm font-medium">Sign out</p>
                <p className="text-muted-foreground text-sm">
                  End your current session on this device.
                </p>
              </div>
              <Button variant="outline" onClick={handleLogout}>
                <LogOut className="size-4" />
                Sign out
              </Button>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="grid gap-1">
                <p className="text-sm font-medium">Delete account</p>
                <p className="text-muted-foreground text-sm">
                  Contact support to delete your account and all associated data.
                </p>
              </div>
              <Button variant="destructive" disabled>
                <Trash2 className="size-4" />
                Delete
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
