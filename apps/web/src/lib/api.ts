const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: string;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(body.error ?? res.statusText, res.status);
  }

  return res.json();
}

// ---------- Auth ----------

export function register(email: string, password: string) {
  return request<{ id: number; email: string; token: string }>(
    "/v1/auth/register",
    { method: "POST", body: JSON.stringify({ email, password }) },
  );
}

export function login(email: string, password: string) {
  return request<{ token: string; user: { id: number; email: string; plan: string } }>(
    "/v1/auth/login",
    { method: "POST", body: JSON.stringify({ email, password }) },
  );
}

export function getMe(token: string) {
  return request<{ id: number; email: string; plan: string }>(
    "/v1/auth/me",
    { headers: { Authorization: `Bearer ${token}` } },
  );
}

// ---------- API Keys ----------

export function listApiKeys(token: string) {
  return request<Array<{ id: number; name: string; prefix: string; createdAt: string }>>(
    "/v1/auth/api-keys",
    { headers: { Authorization: `Bearer ${token}` } },
  );
}

export function createApiKey(token: string, name: string) {
  return request<{ id: number; key: string; name: string }>(
    "/v1/auth/api-keys",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name }),
    },
  );
}

export function revokeApiKey(token: string, id: number) {
  return request<{ success: boolean }>(
    `/v1/auth/api-keys/${id}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

// ---------- Usage ----------

export function getUsage(token: string, days = 30) {
  return request<{ byDay: unknown[]; byEndpoint: unknown[] }>(
    `/v1/auth/usage?days=${days}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
}

export function getUsageSummary(token: string) {
  return request<{
    totalRequests: number;
    requestsToday: number;
    requests30d: number;
    avgResponseTime: number;
    activeKeys: number;
  }>(
    "/v1/auth/usage/summary",
    { headers: { Authorization: `Bearer ${token}` } },
  );
}

// ---------- Billing ----------

export function createCheckoutSession(
  token: string,
  plan: string,
  successUrl: string,
  cancelUrl: string,
) {
  return request<{ url: string; sessionId: string }>(
    "/v1/auth/billing/checkout",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ plan, successUrl, cancelUrl }),
    },
  );
}

export function createPortalSession(token: string, returnUrl: string) {
  return request<{ url: string }>(
    "/v1/auth/billing/portal",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ returnUrl }),
    },
  );
}

export { ApiError };
