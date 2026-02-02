import { RazorpayService } from "./razorpay";
import { StripeService } from "./stripe";
import { PhonePeService } from "./phonepe";
import type { PaymentGateway } from "@/lib/models/Subscription";

export interface PaymentGatewayConfig {
  razorpay?: {
    keyId: string;
    keySecret: string;
  };
  stripe?: {
    secretKey: string;
    publishableKey: string;
    webhookSecret?: string;
  };
  phonepe?: {
    merchantId: string;
    saltKey: string;
    saltIndex: number;
    environment: "sandbox" | "production";
  };
}

export class PaymentGatewayFactory {
  static create(gateway: PaymentGateway, config: PaymentGatewayConfig) {
    switch (gateway) {
      case "razorpay":
        if (!config.razorpay) {
          throw new Error("Razorpay configuration is missing");
        }
        return new RazorpayService(config.razorpay);
      
      case "stripe":
        if (!config.stripe) {
          throw new Error("Stripe configuration is missing");
        }
        return new StripeService(config.stripe);
      
      case "phonepe":
        if (!config.phonepe) {
          throw new Error("PhonePe configuration is missing");
        }
        return new PhonePeService(config.phonepe);
      
      default:
        throw new Error(`Unsupported payment gateway: ${gateway}`);
    }
  }
}

export { RazorpayService } from "./razorpay";
export { StripeService } from "./stripe";
export { PhonePeService } from "./phonepe";
