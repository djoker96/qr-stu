// Email provider abstraction — Resend default, đổi được. Inject fake khi test.
export interface EmailSender {
  sendVerification(to: string, rawToken: string): Promise<void>;
  sendWelcome(to: string): Promise<void>;
  sendPasswordReset(to: string, rawToken: string): Promise<void>;
  sendMagicLink(to: string, rawToken: string): Promise<void>;
}

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly appUrl: string,
  ) {}

  private async send(to: string, subject: string, text: string): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from: this.from, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`resend_failed_${response.status}`);
  }

  sendVerification(to: string, rawToken: string) {
    return this.send(to, "Xác minh email QRStudio", `Xác minh tài khoản: ${this.appUrl}/verify?token=${encodeURIComponent(rawToken)}`);
  }

  sendWelcome(to: string) {
    return this.send(to, "Chào mừng đến QRStudio", "Tài khoản QRStudio của bạn đã sẵn sàng.");
  }

  sendPasswordReset(to: string, rawToken: string) {
    return this.send(to, "Đặt lại mật khẩu QRStudio", `Đặt lại mật khẩu: ${this.appUrl}/reset?token=${encodeURIComponent(rawToken)}`);
  }

  sendMagicLink(to: string, rawToken: string) {
    return this.send(to, "Đăng nhập QRStudio", `Đăng nhập một lần: ${this.appUrl}/login?token=${encodeURIComponent(rawToken)}`);
  }
}

// No-op default (dev/test fallback). Production phải cấu hình Resend.
export class NoopEmailSender implements EmailSender {
  async sendVerification(): Promise<void> {}
  async sendWelcome(): Promise<void> {}
  async sendPasswordReset(): Promise<void> {}
  async sendMagicLink(): Promise<void> {}
}
