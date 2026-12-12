import type { BillingCheckoutInput } from "@starter/contract";

/**
 * 支付通道统一抽象（海外接 Stripe / LemonSqueezy / Creem，国内接微信支付 / 支付宝）
 * 所有通道共享同一张 `payment_events` 唯一键幂等表，防止网络重放重复开通权益。
 */
export interface BillingProvider {
  readonly providerName: "stripe" | "wechat_pay" | "alipay";
  createCheckoutSession(params: {
    userId: string;
    email: string;
    input: BillingCheckoutInput;
  }): Promise<{ checkoutUrl: string; sessionId: string }>;
  verifyWebhookEvent(params: {
    rawBody: Buffer;
    signatureHeader: string;
  }): Promise<{ eventId: string; eventType: string; payload: Record<string, unknown> }>;
}
