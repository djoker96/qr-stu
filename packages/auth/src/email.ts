// Email provider abstraction — Resend default, đổi được. Inject fake khi test.
export interface EmailSender {
  sendVerification(to: string, rawToken: string): Promise<void>;
  sendWelcome(to: string): Promise<void>;
  sendPasswordReset(to: string, rawToken: string): Promise<void>;
  sendMagicLink(to: string, rawToken: string): Promise<void>;
  /** Optional so existing test/integration senders remain source-compatible. */
  sendProTrial?(to: string, subject: string, text: string, key: string): Promise<void>;
  sendBillingReminder?(to: string, kind: string, dueAt: Date, billingUrl: string): Promise<void>;
}

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly appUrl: string,
  ) {}

  private async send(to: string, subject: string, text: string, key?: string): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        ...(key ? { "Idempotency-Key": key } : {}),
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from: this.from, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`resend_failed_${response.status}`);
  }

  sendProTrial(to: string, subject: string, text: string, key: string) {
    return this.send(to, subject, text, key);
  }

  sendVerification(to: string, rawToken: string) {
    return this.send(to, "Xác minh email QR STUDIO", `Xác minh tài khoản: ${this.appUrl}/verify?token=${encodeURIComponent(rawToken)}`);
  }

  sendWelcome(to: string) {
    return this.send(to, "Chào mừng đến QR STUDIO", "Tài khoản QR STUDIO của bạn đã sẵn sàng.");
  }

  sendPasswordReset(to: string, rawToken: string) {
    return this.send(to, "Đặt lại mật khẩu QR STUDIO", `Đặt lại mật khẩu: ${this.appUrl}/reset?token=${encodeURIComponent(rawToken)}`);
  }

  sendMagicLink(to: string, rawToken: string) {
    return this.send(to, "Đăng nhập QR STUDIO", `Đăng nhập một lần: ${this.appUrl}/login?token=${encodeURIComponent(rawToken)}`);
  }

  sendBillingReminder(to: string, kind: string, dueAt: Date, billingUrl: string) {
    const label = kind === "grace" ? "Gói đã đến hạn và đang trong thời gian ân hạn" : `Gói sẽ gia hạn sau ${kind.replace("d", " ngày")}`;
    return this.send(
      to,
      "Nhắc gia hạn gói QR STUDIO",
      `${label}. Hạn thanh toán: ${dueAt.toISOString()}. Thanh toán tại: ${billingUrl}`,
    );
  }
}

// No-op default (dev/test fallback). Production phải cấu hình Resend.
export class NoopEmailSender implements EmailSender {
  async sendVerification(): Promise<void> {}
  async sendWelcome(): Promise<void> {}
  async sendPasswordReset(): Promise<void> {}
  async sendMagicLink(): Promise<void> {}
  async sendProTrial(): Promise<void> {}
  async sendBillingReminder(): Promise<void> {}
}
