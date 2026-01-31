"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { getUsage, getUsageSummary } from "@/lib/api";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface UsageSummary {
  totalRequests: number;
  requestsToday: number;
  requests30d: number;
  avgResponseTime: number;
  activeKeys: number;
}

interface DayUsage {
  date: string;
  count: number;
}

interface EndpointUsage {
  endpoint: string;
  count: number;
}

export default function UsagePage() {
  const { token } = useAuth();
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [byDay, setByDay] = useState<DayUsage[]>([]);
  const [byEndpoint, setByEndpoint] = useState<EndpointUsage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;

    async function fetchData() {
      try {
        const [summaryRes, usageRes] = await Promise.all([
          getUsageSummary(token!),
          getUsage(token!, 30),
        ]);

        if (summaryRes.success) {
          setSummary(summaryRes.data);
        }

        if (usageRes.success) {
          setByDay(usageRes.data.byDay as DayUsage[]);
          const endpoints = (usageRes.data.byEndpoint as EndpointUsage[]).sort(
            (a, b) => b.count - a.count,
          );
          setByEndpoint(endpoints);
        }
      } catch {
        // Errors are silently handled; data stays empty
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [token]);

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Usage</h1>
      </header>
      <Separator />
      <div className="flex flex-1 flex-col gap-6 p-4">
        {/* Summary cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-32" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-20" />
                </CardContent>
              </Card>
            ))
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium">
                    Total Requests
                  </CardTitle>
                  <CardDescription>All time</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {summary?.totalRequests.toLocaleString() ?? "0"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium">
                    Requests Today
                  </CardTitle>
                  <CardDescription>Since midnight UTC</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {summary?.requestsToday.toLocaleString() ?? "0"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium">
                    Last 30 Days
                  </CardTitle>
                  <CardDescription>Rolling window</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {summary?.requests30d.toLocaleString() ?? "0"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium">
                    Active API Keys
                  </CardTitle>
                  <CardDescription>Currently active</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {summary?.activeKeys.toLocaleString() ?? "0"}
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Usage breakdown tabs */}
        <Tabs defaultValue="by-day">
          <TabsList>
            <TabsTrigger value="by-day">By Day</TabsTrigger>
            <TabsTrigger value="by-endpoint">By Endpoint</TabsTrigger>
          </TabsList>

          <TabsContent value="by-day">
            <Card>
              <CardHeader>
                <CardTitle>Daily Usage</CardTitle>
                <CardDescription>
                  Request count per day for the last 30 days
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Requests</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byDay.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={2}
                            className="text-muted-foreground text-center"
                          >
                            No usage data available
                          </TableCell>
                        </TableRow>
                      ) : (
                        byDay.map((day) => (
                          <TableRow key={day.date}>
                            <TableCell>{day.date}</TableCell>
                            <TableCell className="text-right">
                              {day.count.toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="by-endpoint">
            <Card>
              <CardHeader>
                <CardTitle>Endpoint Usage</CardTitle>
                <CardDescription>
                  Request count per endpoint, sorted by most used
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Endpoint</TableHead>
                        <TableHead className="text-right">Requests</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byEndpoint.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={2}
                            className="text-muted-foreground text-center"
                          >
                            No usage data available
                          </TableCell>
                        </TableRow>
                      ) : (
                        byEndpoint.map((ep) => (
                          <TableRow key={ep.endpoint}>
                            <TableCell className="font-mono text-sm">
                              {ep.endpoint}
                            </TableCell>
                            <TableCell className="text-right">
                              {ep.count.toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
