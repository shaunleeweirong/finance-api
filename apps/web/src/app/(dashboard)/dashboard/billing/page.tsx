"use client";

import { useState } from "react";
import { Check, CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/contexts/auth-context";
import { createCheckoutSession, createPortalSession } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const PLAN_ORDER = ["free", "starter", "pro", "enterprise"] as const;
type PlanId = (typeof PLAN_ORDER)[number];

interface PlanDefinition {
  id: PlanId;
  name: string;
  price: string;
  priceAmount: number;
  description: string;
  features: string[];
}

const plans: PlanDefinition[] = [
  {
    id: "starter",
    name: "Starter",
    price: "$9",
    priceAmount: 9,
    description: "For individual developers",
    features: [
      "1,000 requests/day",
      "All endpoints",
      "Email support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$29",
    priceAmount: 29,
    description: "For professional developers and startups",
    features: [
      "10,000 requests/day",
      "All endpoints",
      "Email support",
      "Priority access",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "$99",
    priceAmount: 99,
    description: "For teams and production applications",
    features: [
      "Unlimited requests",
      "All endpoints",
      "Dedicated support",
      "SLA guarantee",
    ],
  },
];

function getPlanIndex(plan: string): number {
  return PLAN_ORDER.indexOf(plan as PlanId);
}

function getCurrentPlanDescription(plan: string): string {
  switch (plan) {
    case "free":
      return "100 requests/day with access to basic endpoints.";
    case "starter":
      return "1,000 requests/day with access to all endpoints and email support.";
    case "pro":
      return "10,000 requests/day with all endpoints, email support, and priority access.";
    case "enterprise":
      return "Unlimited requests with dedicated support and SLA guarantee.";
    default:
      return "100 requests/day with access to basic endpoints.";
  }
}

export default function BillingPage() {
  const { user, token } = useAuth();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(false);

  const currentPlan = user?.plan ?? "free";
  const currentPlanIndex = getPlanIndex(currentPlan);

  async function handlePlanAction(planId: string) {
    if (!token) {
      toast.error("You must be logged in to change your plan.");
      return;
    }

    setLoadingPlan(planId);
    try {
      const res = await createCheckoutSession(
        token,
        planId,
        window.location.origin + "/dashboard/billing?success=true",
        window.location.origin + "/dashboard/billing?canceled=true",
      );

      if (res.success && res.data.url) {
        window.location.href = res.data.url;
      } else {
        toast.error("Failed to create checkout session. Please try again.");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoadingPlan(null);
    }
  }

  async function handleManageSubscription() {
    if (!token) {
      toast.error("You must be logged in to manage your subscription.");
      return;
    }

    setLoadingPortal(true);
    try {
      const res = await createPortalSession(
        token,
        window.location.origin + "/dashboard/billing",
      );

      if (res.success && res.data.url) {
        window.location.href = res.data.url;
      } else {
        toast.error("Failed to open billing portal. Please try again.");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoadingPortal(false);
    }
  }

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Billing</h1>
      </header>
      <Separator />
      <div className="flex flex-1 flex-col gap-8 p-4 md:p-6">
        {/* Current Plan */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <CardTitle>Current Plan</CardTitle>
              <Badge variant={currentPlan === "free" ? "secondary" : "default"}>
                {currentPlan === "free"
                  ? "Free"
                  : currentPlan.charAt(0).toUpperCase() + currentPlan.slice(1)}
              </Badge>
            </div>
            <CardDescription>
              {currentPlan === "free"
                ? "You're on the free plan. Upgrade to unlock more requests and features."
                : getCurrentPlanDescription(currentPlan)}
            </CardDescription>
          </CardHeader>
          {currentPlan !== "free" && (
            <CardFooter>
              <Button
                variant="outline"
                onClick={handleManageSubscription}
                disabled={loadingPortal}
              >
                {loadingPortal ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <CreditCard />
                )}
                Manage Subscription
              </Button>
            </CardFooter>
          )}
        </Card>

        {/* Plan Cards */}
        <div>
          <h2 className="text-lg font-semibold">
            {currentPlan === "free" ? "Choose a Plan" : "Change Plan"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {currentPlan === "free"
              ? "Upgrade to get more requests and premium features."
              : "Upgrade or downgrade your subscription at any time."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const planIndex = getPlanIndex(plan.id);
            const isCurrent = plan.id === currentPlan;
            const isUpgrade = planIndex > currentPlanIndex;
            const isDowngrade = planIndex < currentPlanIndex;
            const isHighlighted = isCurrent || (currentPlan === "free" && plan.id === "pro");

            return (
              <Card
                key={plan.id}
                className={
                  isHighlighted
                    ? "relative border-primary shadow-md"
                    : ""
                }
              >
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge>Current</Badge>
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-2">
                    <span className="text-4xl font-bold">{plan.price}</span>
                    <span className="text-muted-foreground">/mo</span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  <ul className="space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <Check className="size-4 shrink-0 text-primary" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  {isCurrent ? (
                    <Button className="w-full" disabled>
                      Current Plan
                    </Button>
                  ) : isUpgrade ? (
                    <Button
                      className="w-full"
                      onClick={() => handlePlanAction(plan.id)}
                      disabled={loadingPlan !== null}
                    >
                      {loadingPlan === plan.id && (
                        <Loader2 className="animate-spin" />
                      )}
                      Upgrade to {plan.name}
                    </Button>
                  ) : isDowngrade ? (
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => handlePlanAction(plan.id)}
                      disabled={loadingPlan !== null}
                    >
                      {loadingPlan === plan.id && (
                        <Loader2 className="animate-spin" />
                      )}
                      Downgrade
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      onClick={() => handlePlanAction(plan.id)}
                      disabled={loadingPlan !== null}
                    >
                      {loadingPlan === plan.id && (
                        <Loader2 className="animate-spin" />
                      )}
                      Upgrade to {plan.name}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}
