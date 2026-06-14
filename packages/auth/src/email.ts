// Email provider abstraction — Resend default, đổi được. Inject fake khi test.
export interface EmailSender {
  sendVerification(to: string, rawToken: string): Promise<void>;
  sendWelcome(to: string): Promise<void>;
  sendPasswordReset(to: string, rawToken: string): Promise<void>;
  sendMagicLink(to: string, rawToken: string): Promise<void>;
}

// No-op default (dev/test fallback). Production: ResendEmailSender (chưa impl — cần API key).
export class NoopEmailSender implements EmailSender {
  async sendVerification(): Promise<void> {}
  async sendWelcome(): Promise<void> {}
  async sendPasswordReset(): Promise<void> {}
  async sendMagicLink(): Promise<void> {}
}
