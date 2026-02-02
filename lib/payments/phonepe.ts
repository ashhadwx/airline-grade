/**
 * PhonePe Payment Gateway Integration
 * Documentation: https://developer.phonepe.com/
 * 
 * Note: PhonePe requires merchant credentials and uses different APIs.
 * This is a basic structure that can be extended based on PhonePe's API documentation.
 */

export interface PhonePeConfig {
  merchantId: string;
  saltKey: string;
  saltIndex: number;
  environment: "sandbox" | "production";
}

export interface PhonePePaymentParams {
  amount: number; // Amount in paise
  merchantTransactionId: string;
  merchantUserId: string;
  redirectUrl: string;
  redirectMode: "POST" | "REDIRECT";
  callbackUrl: string;
  mobileNumber?: string;
}

export class PhonePeService {
  private merchantId: string;
  private saltKey: string;
  private saltIndex: number;
  private baseUrl: string;

  constructor(config: PhonePeConfig) {
    this.merchantId = config.merchantId;
    this.saltKey = config.saltKey;
    this.saltIndex = config.saltIndex;
    this.baseUrl =
      config.environment === "sandbox"
        ? "https://api-preprod.phonepe.com/apis/pg-sandbox"
        : "https://api.phonepe.com/apis/pg-sandbox"; // Update with production URL
  }

  /**
   * Generate X-VERIFY header for PhonePe API
   */
  private generateXVerify(payload: string): string {
    const crypto = require("crypto");
    const hash = crypto
      .createHash("sha256")
      .update(`${payload}${this.saltKey}`)
      .digest("hex");
    return `${hash}###${this.saltIndex}`;
  }

  /**
   * Create payment request
   */
  async initiatePayment(params: PhonePePaymentParams) {
    const payload = {
      merchantId: this.merchantId,
      merchantTransactionId: params.merchantTransactionId,
      merchantUserId: params.merchantUserId,
      amount: params.amount,
      redirectUrl: params.redirectUrl,
      redirectMode: params.redirectMode,
      callbackUrl: params.callbackUrl,
      mobileNumber: params.mobileNumber,
      paymentInstrument: {
        type: "PAY_PAGE",
      },
    };

    const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString("base64");
    const xVerify = this.generateXVerify(payloadBase64);

    const response = await fetch(`${this.baseUrl}/pg/v1/pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": xVerify,
        Accept: "application/json",
      },
      body: JSON.stringify({
        request: payloadBase64,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`PhonePe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Check payment status
   */
  async checkPaymentStatus(merchantTransactionId: string) {
    const endpoint = `/pg/v1/status/${this.merchantId}/${merchantTransactionId}`;
    const xVerify = this.generateXVerify(endpoint);

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": xVerify,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`PhonePe API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Verify callback signature
   */
  verifyCallback(payload: string, xVerify: string): boolean {
    const expectedXVerify = this.generateXVerify(payload);
    return expectedXVerify === xVerify;
  }
}
