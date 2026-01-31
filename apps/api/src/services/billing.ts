import Stripe from "stripe";
import { pool } from "../config/database.js";
import { config } from "../config/index.js";

const stripe = config.STRIPE_SECRET_KEY
  ? new Stripe(config.STRIPE_SECRET_KEY)
  : null;

const PRICE_IDS: Record<string, string> = {
  starter: "price_starter_monthly",
  pro: "price_pro_monthly",
  enterprise: "price_enterprise_monthly",
};

export async function getOrCreateStripeCustomer(userId: number, email: string): Promise<string> {
  if (!stripe) throw new Error("Stripe is not configured");

  // Check if user already has a Stripe customer
  const result = await pool.query(
    "SELECT stripe_customer_id FROM users WHERE id = $1",
    [userId],
  );

  if (result.rows[0]?.stripe_customer_id) {
    return result.rows[0].stripe_customer_id;
  }

  // Create new Stripe customer
  const customer = await stripe.customers.create({
    email,
    metadata: { userId: String(userId) },
  });

  await pool.query(
    "UPDATE users SET stripe_customer_id = $1, updated_at = NOW() WHERE id = $2",
    [customer.id, userId],
  );

  return customer.id;
}

export async function createCheckoutSession(
  userId: number,
  email: string,
  plan: string,
  successUrl: string,
  cancelUrl: string,
) {
  if (!stripe) throw new Error("Stripe is not configured");

  const priceId = PRICE_IDS[plan];
  if (!priceId) throw new Error(`Invalid plan: ${plan}`);

  const customerId = await getOrCreateStripeCustomer(userId, email);

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: { userId: String(userId), plan },
  });

  return { url: session.url, sessionId: session.id };
}

export async function createPortalSession(userId: number, email: string, returnUrl: string) {
  if (!stripe) throw new Error("Stripe is not configured");

  const customerId = await getOrCreateStripeCustomer(userId, email);

  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });

  return { url: session.url };
}

export async function handleWebhookEvent(payload: string, signature: string) {
  if (!stripe || !config.STRIPE_WEBHOOK_SECRET) {
    throw new Error("Stripe webhooks not configured");
  }

  const event = stripe.webhooks.constructEvent(
    payload,
    signature,
    config.STRIPE_WEBHOOK_SECRET,
  );

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const plan = session.metadata?.plan;
      if (userId && plan) {
        await pool.query(
          "UPDATE users SET plan = $1, updated_at = NOW() WHERE id = $2",
          [plan, parseInt(userId, 10)],
        );
      }
      break;
    }
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;
      await pool.query(
        "UPDATE users SET plan = 'free', updated_at = NOW() WHERE stripe_customer_id = $1",
        [customerId],
      );
      break;
    }
    case "customer.subscription.updated": {
      // Handle plan changes via subscription update if needed
      break;
    }
  }

  return { received: true };
}

export async function updateUserPlan(userId: number, plan: string) {
  await pool.query(
    "UPDATE users SET plan = $1, updated_at = NOW() WHERE id = $2",
    [plan, userId],
  );
}
