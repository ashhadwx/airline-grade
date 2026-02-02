/**
 * Stripe Payment Gateway Integration
 * Documentation: https://stripe.com/docs/api
 */

export interface StripeConfig {
  secretKey: string;
  publishableKey: string;
}

export interface StripeSubscriptionParams {
  customerId: string;
  priceId: string;
  metadata?: Record<string, string>;
}

export interface StripePaymentParams {
  amount: number; // Amount in cents (smallest currency unit)
  currency: string;
  metadata?: Record<string, string>;
}

export class StripeService {
  private secretKey: string;
  private publishableKey: string;
  private baseUrl = "https://api.stripe.com/v1";

  constructor(config: StripeConfig) {
    this.secretKey = config.secretKey;
    this.publishableKey = config.publishableKey;
  }

  private getAuthHeader(): string {
    return `Bearer ${this.secretKey}`;
  }

  /**
   * Create a subscription
   */
  async createSubscription(params: StripeSubscriptionParams) {
    const formData = new URLSearchParams();
    formData.append("customer", params.customerId);
    formData.append("items[0][price]", params.priceId);
    
    if (params.metadata) {
      Object.entries(params.metadata).forEach(([key, value]) => {
        formData.append(`metadata[${key}]`, value);
      });
    }

    const response = await fetch(`${this.baseUrl}/subscriptions`, {
      method: "POST",
      headers: {
        Authorization: this.getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Stripe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Create a payment intent
   */
  async createPaymentIntent(params: StripePaymentParams) {
    const formData = new URLSearchParams();
    formData.append("amount", params.amount.toString());
    formData.append("currency", params.currency);
    formData.append("automatic_payment_methods[enabled]", "true");
    
    if (params.metadata) {
      Object.entries(params.metadata).forEach(([key, value]) => {
        formData.append(`metadata[${key}]`, value);
      });
    }

    const response = await fetch(`${this.baseUrl}/payment_intents`, {
      method: "POST",
      headers: {
        Authorization: this.getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Stripe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(payload: string, signature: string, webhookSecret: string): boolean {
    const crypto = require("crypto");
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(payload)
      .digest("hex");
    return expectedSignature === signature;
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
      throw new Error(`Stripe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(subscriptionId: string, cancelImmediately = false) {
    const formData = new URLSearchParams();
    if (cancelImmediately) {
      formData.append("cancel_at_period_end", "false");
    } else {
      formData.append("cancel_at_period_end", "true");
    }

    const response = await fetch(`${this.baseUrl}/subscriptions/${subscriptionId}`, {
      method: "POST",
      headers: {
        Authorization: this.getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Stripe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Create or retrieve customer
   */
  async createCustomer(email: string, name?: string, metadata?: Record<string, string>) {
    const formData = new URLSearchParams();
    formData.append("email", email);
    if (name) formData.append("name", name);
    if (metadata) {
      Object.entries(metadata).forEach(([key, value]) => {
        formData.append(`metadata[${key}]`, value);
      });
    }

    const response = await fetch(`${this.baseUrl}/customers`, {
      method: "POST",
      headers: {
        Authorization: this.getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Stripe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }
}
