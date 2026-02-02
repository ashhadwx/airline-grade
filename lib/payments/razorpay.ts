/**
 * Razorpay Payment Gateway Integration
 * Documentation: https://razorpay.com/docs/api/
 */

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
}

export interface RazorpaySubscriptionParams {
  planId: string;
  customerId: string;
  startAt?: number; // Unix timestamp
  totalCount?: number; // For fixed plans
  notes?: Record<string, string>;
}

export interface RazorpayPaymentParams {
  amount: number; // Amount in paise (smallest currency unit)
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

export class RazorpayService {
  private keyId: string;
  private keySecret: string;
  private baseUrl = "https://api.razorpay.com/v1";

  constructor(config: RazorpayConfig) {
    this.keyId = config.keyId;
    this.keySecret = config.keySecret;
  }

  private getAuthHeader(): string {
    const credentials = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
    return `Basic ${credentials}`;
  }

  /**
   * Create a subscription
   */
  async createSubscription(params: RazorpaySubscriptionParams) {
    const response = await fetch(`${this.baseUrl}/subscriptions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.getAuthHeader(),
      },
      body: JSON.stringify({
        plan_id: params.planId,
        customer_notify: 1,
        total_count: params.totalCount || 12, // Default 12 cycles
        start_at: params.startAt || Math.floor(Date.now() / 1000),
        notes: params.notes || {},
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Razorpay API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Create a payment order
   */
  async createOrder(params: RazorpayPaymentParams) {
    const response = await fetch(`${this.baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.getAuthHeader(),
      },
      body: JSON.stringify({
        amount: params.amount,
        currency: params.currency,
        receipt: params.receipt,
        notes: params.notes || {},
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Razorpay API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Verify payment signature
   */
  verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
    const crypto = require("crypto");
    const generatedSignature = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    return generatedSignature === signature;
  }

  /**
   * Get subscription details
   */
  async getSubscription(subscriptionId: string) {
    const response = await fetch(`${this.baseUrl}/subscriptions/${subscriptionId}`, {
      headers: {
        Authorization: this.getAuthHeader(),
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Razorpay API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(subscriptionId: string) {
    const response = await fetch(`${this.baseUrl}/subscriptions/${subscriptionId}/cancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.getAuthHeader(),
      },
      body: JSON.stringify({
        cancel_at_cycle_end: 0, // Cancel immediately
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Razorpay API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }
}
