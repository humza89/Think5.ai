export type PayoutStatus = "PENDING" | "ON_HOLD" | "SCHEDULED" | "PAID" | "FAILED";

export interface PayoutTransferRequest {
  transferId: string;
  amountCents: number;
  currency: string;
  destinationAccountId: string;
  metadata?: Record<string, string>;
}

export interface PayoutTransferResult {
  transferId: string;
  status: PayoutStatus;
  providerReferenceId?: string;
  failureReason?: string;
}

export interface PayoutProvider {
  name: string;
  createOnboardingLink(params: { userId: string; email: string; returnUrl: string; refreshUrl: string }): Promise<{ url: string; accountId: string }>;
  createTransfer(request: PayoutTransferRequest): Promise<PayoutTransferResult>;
  getTransferStatus(transferId: string): Promise<PayoutTransferResult>;
}

export class InMemoryPayoutProvider implements PayoutProvider {
  public name = "InMemoryPayoutProvider";
  private transfers = new Map<string, PayoutTransferResult>();
  private accounts = new Map<string, string>();

  async createOnboardingLink(params: { userId: string; email: string; returnUrl: string; refreshUrl: string }): Promise<{ url: string; accountId: string }> {
    const accountId = `acct_${Math.random().toString(36).substring(2, 11)}`;
    this.accounts.set(params.userId, accountId);
    return {
      url: `https://connect.think5.ai/mock/onboard?account=${accountId}&return=${encodeURIComponent(params.returnUrl)}`,
      accountId,
    };
  }

  async createTransfer(request: PayoutTransferRequest): Promise<PayoutTransferResult> {
    const result: PayoutTransferResult = {
      transferId: request.transferId,
      status: "PAID",
      providerReferenceId: `tr_${Math.random().toString(36).substring(2, 11)}`,
    };
    this.transfers.set(request.transferId, result);
    return result;
  }

  async getTransferStatus(transferId: string): Promise<PayoutTransferResult> {
    const transfer = this.transfers.get(transferId);
    if (!transfer) {
      return {
        transferId,
        status: "PENDING",
      };
    }
    return transfer;
  }

  // Helper for test simulation
  public setTransferStatus(transferId: string, status: PayoutStatus, failureReason?: string) {
    const existing = this.transfers.get(transferId) || { transferId, status };
    existing.status = status;
    if (failureReason) existing.failureReason = failureReason;
    this.transfers.set(transferId, existing);
  }
}

export class StripeConnectPayoutProvider implements PayoutProvider {
  public name = "StripeConnectPayoutProvider";
  private secretKey: string;

  constructor(secretKey?: string) {
    this.secretKey = secretKey || process.env.STRIPE_SECRET_KEY || "";
  }

  private async stripeFetch(endpoint: string, bodyParams: Record<string, any>): Promise<any> {
    const formData = new URLSearchParams();
    const appendParam = (prefix: string, value: any) => {
      if (value === undefined || value === null) return;
      if (typeof value === "object" && !Array.isArray(value)) {
        for (const [k, v] of Object.entries(value)) {
          appendParam(`${prefix}[${k}]`, v);
        }
      } else {
        formData.append(prefix, String(value));
      }
    };

    for (const [k, v] of Object.entries(bodyParams)) {
      appendParam(k, v);
    }

    const response = await fetch(`https://api.stripe.com/v1${endpoint}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Stripe-Version": "2023-10-16",
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Stripe API error (${response.status}) on ${endpoint}: ${errText}`);
    }

    return await response.json();
  }

  async createOnboardingLink(params: { userId: string; email: string; returnUrl: string; refreshUrl: string }): Promise<{ url: string; accountId: string }> {
    // 1. Create Connect Account
    const account = await this.stripeFetch("/accounts", {
      type: "express",
      email: params.email,
      metadata: { userId: params.userId },
    });

    const accountId = account.id;

    // 2. Create Account Link for onboarding
    const link = await this.stripeFetch("/account_links", {
      account: accountId,
      refresh_url: params.refreshUrl,
      return_url: params.returnUrl,
      type: "account_onboarding",
    });

    return {
      url: link.url,
      accountId,
    };
  }

  async createTransfer(request: PayoutTransferRequest): Promise<PayoutTransferResult> {
    try {
      const transfer = await this.stripeFetch("/transfers", {
        amount: request.amountCents,
        currency: request.currency || "usd",
        destination: request.destinationAccountId,
        transfer_group: request.transferId,
        metadata: {
          transferId: request.transferId,
          ...(request.metadata || {}),
        },
      });

      return {
        transferId: request.transferId,
        status: "PAID",
        providerReferenceId: transfer.id,
      };
    } catch (error: any) {
      return {
        transferId: request.transferId,
        status: "FAILED",
        failureReason: error.message,
      };
    }
  }

  async getTransferStatus(transferId: string): Promise<PayoutTransferResult> {
    // In Stripe, transfers are synchronous; we can query via search or balance transactions / transfers endpoint
    const response = await fetch(`https://api.stripe.com/v1/transfers?transfer_group=${encodeURIComponent(transferId)}&limit=1`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${this.secretKey}`,
        "Stripe-Version": "2023-10-16",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch transfer status for ${transferId}`);
    }

    const json = await response.json();
    const data = json.data;
    if (!data || data.length === 0) {
      return {
        transferId,
        status: "PENDING",
      };
    }

    const tr = data[0];
    return {
      transferId,
      status: tr.reversed ? "FAILED" : "PAID",
      providerReferenceId: tr.id,
    };
  }
}

export class WisePayoutProvider implements PayoutProvider {
  public name = "WisePayoutProvider";
  private apiToken: string;
  private baseUrl: string;

  constructor(apiToken?: string, baseUrl = "https://api.transferwise.com/v1") {
    this.apiToken = apiToken || process.env.WISE_API_TOKEN || "";
    this.baseUrl = baseUrl;
  }

  async createOnboardingLink(params: { userId: string; email: string; returnUrl: string; refreshUrl: string }): Promise<{ url: string; accountId: string }> {
    const accountId = `wise_${params.userId}`;
    return {
      url: `https://wise.com/recipients/setup?email=${encodeURIComponent(params.email)}&return=${encodeURIComponent(params.returnUrl)}`,
      accountId,
    };
  }

  async createTransfer(request: PayoutTransferRequest): Promise<PayoutTransferResult> {
    if (!this.apiToken) {
      return { transferId: request.transferId, status: "FAILED", failureReason: "WISE_API_TOKEN not configured" };
    }
    const res = await fetch(`${this.baseUrl}/transfers`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        targetAccount: request.destinationAccountId,
        customerTransactionId: request.transferId,
        details: { reference: `Think5 Payout ${request.transferId}` },
      }),
    });
    if (!res.ok) {
      return { transferId: request.transferId, status: "FAILED", failureReason: `Wise API error ${res.status}` };
    }
    const data = await res.json();
    return { transferId: request.transferId, status: "SCHEDULED", providerReferenceId: String(data.id ?? request.transferId) };
  }

  async getTransferStatus(transferId: string): Promise<PayoutTransferResult> {
    if (!this.apiToken) {
      return { transferId, status: "PENDING" };
    }
    const res = await fetch(`${this.baseUrl}/transfers/${encodeURIComponent(transferId)}`, {
      headers: { Authorization: `Bearer ${this.apiToken}` },
    });
    if (!res.ok) {
      return { transferId, status: "PENDING" };
    }
    const data = await res.json();
    const status: PayoutStatus = data.status === "outgoing_payment_sent" ? "PAID" : data.status === "cancelled" ? "FAILED" : "SCHEDULED";
    return { transferId, status, providerReferenceId: String(data.id ?? transferId) };
  }
}

const WISE_FALLBACK_COUNTRIES = new Set(["BR", "PK", "NG", "AR", "EG"]);

export function getPayoutProvider(countryCode?: string | null): PayoutProvider {
  if (countryCode && WISE_FALLBACK_COUNTRIES.has(countryCode.toUpperCase()) && process.env.WISE_API_TOKEN) {
    return new WisePayoutProvider(process.env.WISE_API_TOKEN);
  }
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (secretKey) {
    return new StripeConnectPayoutProvider(secretKey);
  }
  return new InMemoryPayoutProvider();
}
