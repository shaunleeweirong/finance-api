import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Hoisted mock functions — vi.hoisted runs before vi.mock factory hoisting
// ---------------------------------------------------------------------------
const {
  mockCustomersCreate,
  mockCheckoutSessionsCreate,
  mockBillingPortalSessionsCreate,
  mockWebhooksConstructEvent,
} = vi.hoisted(() => ({
  mockCustomersCreate: vi.fn(),
  mockCheckoutSessionsCreate: vi.fn(),
  mockBillingPortalSessionsCreate: vi.fn(),
  mockWebhooksConstructEvent: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Mocks — must come before any imports that depend on them
// ---------------------------------------------------------------------------
vi.mock("../../src/config/database.js", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("../../src/config/redis.js", () => ({
  redis: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue("OK"),
    keys: vi.fn().mockResolvedValue([]),
    del: vi.fn().mockResolvedValue(0),
    on: vi.fn(),
  },
}));

vi.mock("../../src/config/index.js", () => ({
  config: {
    JWT_SECRET: "test-secret-key-for-testing",
    STRIPE_SECRET_KEY: "sk_test_fake",
    STRIPE_WEBHOOK_SECRET: "whsec_test_fake",
  },
}));

vi.mock("stripe", () => {
  // Must use regular function (not arrow) so it can be called with `new`
  function MockStripe() {
    return {
      customers: {
        create: mockCustomersCreate,
      },
      checkout: {
        sessions: {
          create: mockCheckoutSessionsCreate,
        },
      },
      billingPortal: {
        sessions: {
          create: mockBillingPortalSessionsCreate,
        },
      },
      webhooks: {
        constructEvent: mockWebhooksConstructEvent,
      },
    };
  }
  return { default: MockStripe };
});

// ---------------------------------------------------------------------------
// Imports — after all mocks
// ---------------------------------------------------------------------------
import {
  getOrCreateStripeCustomer,
  createCheckoutSession,
  createPortalSession,
  handleWebhookEvent,
  updateUserPlan,
} from "../../src/services/billing.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// getOrCreateStripeCustomer
// ---------------------------------------------------------------------------
describe("getOrCreateStripeCustomer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns existing stripe_customer_id when user already has one", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [{ stripe_customer_id: "cus_existing123" }],
    });

    const result = await getOrCreateStripeCustomer(1, "test@example.com");

    expect(result).toBe("cus_existing123");
    expect(mockPool.query).toHaveBeenCalledTimes(1);
    expect(mockPool.query).toHaveBeenCalledWith(
      "SELECT stripe_customer_id FROM users WHERE id = $1",
      [1],
    );
    expect(mockCustomersCreate).not.toHaveBeenCalled();
  });

  it("creates new Stripe customer when user has no stripe_customer_id", async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ stripe_customer_id: null }] })
      .mockResolvedValueOnce({ rows: [] }); // UPDATE query

    mockCustomersCreate.mockResolvedValueOnce({ id: "cus_new456" });

    const result = await getOrCreateStripeCustomer(2, "new@example.com");

    expect(result).toBe("cus_new456");
    expect(mockCustomersCreate).toHaveBeenCalledWith({
      email: "new@example.com",
      metadata: { userId: "2" },
    });
    expect(mockPool.query).toHaveBeenCalledTimes(2);
    expect(mockPool.query).toHaveBeenCalledWith(
      "UPDATE users SET stripe_customer_id = $1, updated_at = NOW() WHERE id = $2",
      ["cus_new456", 2],
    );
  });

  it("creates new Stripe customer when user row has no stripe_customer_id column", async () => {
    mockPool.query
      .mockResolvedValueOnce({ rows: [{}] }) // No stripe_customer_id key
      .mockResolvedValueOnce({ rows: [] });

    mockCustomersCreate.mockResolvedValueOnce({ id: "cus_fresh789" });

    const result = await getOrCreateStripeCustomer(3, "fresh@example.com");

    expect(result).toBe("cus_fresh789");
    expect(mockCustomersCreate).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// createCheckoutSession
// ---------------------------------------------------------------------------
describe("createCheckoutSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates checkout session with correct parameters", async () => {
    // getOrCreateStripeCustomer lookup
    mockPool.query.mockResolvedValueOnce({
      rows: [{ stripe_customer_id: "cus_abc" }],
    });

    mockCheckoutSessionsCreate.mockResolvedValueOnce({
      url: "https://checkout.stripe.com/session123",
      id: "cs_test_session123",
    });

    const result = await createCheckoutSession(
      1,
      "user@example.com",
      "pro",
      "https://app.com/success",
      "https://app.com/cancel",
    );

    expect(result).toEqual({
      url: "https://checkout.stripe.com/session123",
      sessionId: "cs_test_session123",
    });

    expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith({
      customer: "cus_abc",
      mode: "subscription",
      line_items: [{ price: "price_pro_monthly", quantity: 1 }],
      success_url: "https://app.com/success",
      cancel_url: "https://app.com/cancel",
      metadata: { userId: "1", plan: "pro" },
    });
  });

  it("uses correct price ID for each plan tier", async () => {
    const plans = [
      { plan: "starter", priceId: "price_starter_monthly" },
      { plan: "pro", priceId: "price_pro_monthly" },
      { plan: "enterprise", priceId: "price_enterprise_monthly" },
    ];

    for (const { plan, priceId } of plans) {
      vi.clearAllMocks();

      mockPool.query.mockResolvedValueOnce({
        rows: [{ stripe_customer_id: "cus_test" }],
      });

      mockCheckoutSessionsCreate.mockResolvedValueOnce({
        url: "https://checkout.stripe.com/test",
        id: "cs_test",
      });

      await createCheckoutSession(
        1,
        "test@example.com",
        plan,
        "https://app.com/success",
        "https://app.com/cancel",
      );

      expect(mockCheckoutSessionsCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          line_items: [{ price: priceId, quantity: 1 }],
        }),
      );
    }
  });

  it("throws error for invalid plan", async () => {
    await expect(
      createCheckoutSession(
        1,
        "test@example.com",
        "invalid_plan",
        "https://app.com/success",
        "https://app.com/cancel",
      ),
    ).rejects.toThrow("Invalid plan: invalid_plan");

    expect(mockCheckoutSessionsCreate).not.toHaveBeenCalled();
  });

  it("throws error for free plan (not in PRICE_IDS)", async () => {
    await expect(
      createCheckoutSession(
        1,
        "test@example.com",
        "free",
        "https://app.com/success",
        "https://app.com/cancel",
      ),
    ).rejects.toThrow("Invalid plan: free");
  });
});

// ---------------------------------------------------------------------------
// createPortalSession
// ---------------------------------------------------------------------------
describe("createPortalSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates billing portal session with correct parameters", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [{ stripe_customer_id: "cus_portal" }],
    });

    mockBillingPortalSessionsCreate.mockResolvedValueOnce({
      url: "https://billing.stripe.com/portal/session_xyz",
    });

    const result = await createPortalSession(
      1,
      "user@example.com",
      "https://app.com/dashboard",
    );

    expect(result).toEqual({
      url: "https://billing.stripe.com/portal/session_xyz",
    });

    expect(mockBillingPortalSessionsCreate).toHaveBeenCalledWith({
      customer: "cus_portal",
      return_url: "https://app.com/dashboard",
    });
  });

  it("creates Stripe customer if needed before portal session", async () => {
    // No existing customer
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ stripe_customer_id: null }] })
      .mockResolvedValueOnce({ rows: [] }); // UPDATE

    mockCustomersCreate.mockResolvedValueOnce({ id: "cus_new_portal" });

    mockBillingPortalSessionsCreate.mockResolvedValueOnce({
      url: "https://billing.stripe.com/portal/new",
    });

    const result = await createPortalSession(
      5,
      "newuser@example.com",
      "https://app.com/settings",
    );

    expect(result.url).toBe("https://billing.stripe.com/portal/new");
    expect(mockCustomersCreate).toHaveBeenCalledTimes(1);
    expect(mockBillingPortalSessionsCreate).toHaveBeenCalledWith({
      customer: "cus_new_portal",
      return_url: "https://app.com/settings",
    });
  });
});

// ---------------------------------------------------------------------------
// handleWebhookEvent
// ---------------------------------------------------------------------------
describe("handleWebhookEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates user plan on checkout.session.completed", async () => {
    mockWebhooksConstructEvent.mockReturnValueOnce({
      type: "checkout.session.completed",
      data: {
        object: {
          metadata: { userId: "42", plan: "pro" },
        },
      },
    });

    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await handleWebhookEvent('{"test":"payload"}', "sig_test");

    expect(result).toEqual({ received: true });
    expect(mockWebhooksConstructEvent).toHaveBeenCalledWith(
      '{"test":"payload"}',
      "sig_test",
      "whsec_test_fake",
    );
    expect(mockPool.query).toHaveBeenCalledWith(
      "UPDATE users SET plan = $1, updated_at = NOW() WHERE id = $2",
      ["pro", 42],
    );
  });

  it("does not update plan if metadata is missing userId", async () => {
    mockWebhooksConstructEvent.mockReturnValueOnce({
      type: "checkout.session.completed",
      data: {
        object: {
          metadata: {},
        },
      },
    });

    const result = await handleWebhookEvent("{}", "sig_test");

    expect(result).toEqual({ received: true });
    expect(mockPool.query).not.toHaveBeenCalled();
  });

  it("resets plan to free on customer.subscription.deleted", async () => {
    mockWebhooksConstructEvent.mockReturnValueOnce({
      type: "customer.subscription.deleted",
      data: {
        object: {
          customer: "cus_deleted123",
        },
      },
    });

    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await handleWebhookEvent("{}", "sig_test");

    expect(result).toEqual({ received: true });
    expect(mockPool.query).toHaveBeenCalledWith(
      "UPDATE users SET plan = 'free', updated_at = NOW() WHERE stripe_customer_id = $1",
      ["cus_deleted123"],
    );
  });

  it("handles customer.subscription.updated without errors", async () => {
    mockWebhooksConstructEvent.mockReturnValueOnce({
      type: "customer.subscription.updated",
      data: {
        object: {
          customer: "cus_updated",
        },
      },
    });

    const result = await handleWebhookEvent("{}", "sig_test");

    expect(result).toEqual({ received: true });
    expect(mockPool.query).not.toHaveBeenCalled();
  });

  it("throws when constructEvent fails (invalid signature)", async () => {
    mockWebhooksConstructEvent.mockImplementationOnce(() => {
      throw new Error("Invalid signature");
    });

    await expect(
      handleWebhookEvent("{}", "bad_signature"),
    ).rejects.toThrow("Invalid signature");
  });
});

// ---------------------------------------------------------------------------
// updateUserPlan
// ---------------------------------------------------------------------------
describe("updateUserPlan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates user plan with correct SQL", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await updateUserPlan(10, "starter");

    expect(mockPool.query).toHaveBeenCalledWith(
      "UPDATE users SET plan = $1, updated_at = NOW() WHERE id = $2",
      ["starter", 10],
    );
  });

  it("can set plan back to free", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await updateUserPlan(10, "free");

    expect(mockPool.query).toHaveBeenCalledWith(
      "UPDATE users SET plan = $1, updated_at = NOW() WHERE id = $2",
      ["free", 10],
    );
  });

  it("can set plan to enterprise", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await updateUserPlan(99, "enterprise");

    expect(mockPool.query).toHaveBeenCalledWith(
      "UPDATE users SET plan = $1, updated_at = NOW() WHERE id = $2",
      ["enterprise", 99],
    );
  });
});
