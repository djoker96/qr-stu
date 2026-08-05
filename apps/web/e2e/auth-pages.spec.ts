import { expect, test } from "@playwright/test";

test("đăng ký hiển thị tiến độ chính sách mật khẩu và xác nhận mật khẩu", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/register");

  const email = page.getByLabel("Email", { exact: true });
  const password = page.getByLabel("Mật khẩu", { exact: true });
  const confirmPassword = page.getByLabel("Xác nhận mật khẩu", { exact: true });
  const submit = page.getByRole("button", { name: "Đăng ký", exact: true });
  const googleSignup = page.getByRole("link", { name: "Đăng ký với Google" });

  await expect(submit).toBeDisabled();
  await expect(googleSignup).toHaveAttribute("href", "/api/auth/oauth/google");
  await expect(page.getByTestId("password-rule-minLength")).toHaveAttribute("data-state", "pending");
  await expect(page.getByTestId("password-rule-uppercase")).toHaveAttribute("data-state", "pending");
  await expect(page.getByTestId("password-rule-number")).toHaveAttribute("data-state", "pending");
  await expect(page.getByTestId("password-rule-special")).toHaveAttribute("data-state", "pending");

  await email.focus();
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("password-visibility-toggle")).toBeFocused();

  await password.fill("abcdefgh");
  await expect(page.getByTestId("password-rule-minLength")).toHaveAttribute("data-state", "success");
  await expect(page.getByTestId("password-rule-uppercase")).toHaveAttribute("data-state", "pending");

  await password.fill("Abcdefgh");
  await expect(page.getByTestId("password-rule-uppercase")).toHaveAttribute("data-state", "success");

  await password.fill("Abcdefg1");
  await expect(page.getByTestId("password-rule-number")).toHaveAttribute("data-state", "success");

  await password.fill("Abcdef1!");
  await expect(page.getByTestId("password-rule-special")).toHaveAttribute("data-state", "success");

  await email.fill("user@example.com");
  await confirmPassword.fill("khac-mat-khau");
  await expect(page.getByText("Mật khẩu xác nhận không khớp.")).toBeVisible();
  await expect(submit).toBeDisabled();

  await confirmPassword.fill("Abcdef1!");
  await expect(page.getByText("Mật khẩu xác nhận không khớp.")).toHaveCount(0);
  await expect(submit).toBeEnabled();

  await page.getByTestId("password-visibility-toggle").click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByTestId("password-confirmation-visibility-toggle").click();
  await expect(confirmPassword).toHaveAttribute("type", "text");

  await page.route("/api/auth/register", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      email: "user@example.com",
      password: "Abcdef1!",
      captchaToken: "dev",
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  await submit.click();
  await expect(page.getByRole("heading", { name: "Kiểm tra email" })).toBeVisible();
});

test("auth pages preserve login actions and respond at each supported breakpoint", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");

  await expect(page.getByTestId("auth-visual")).toBeVisible();
  await expect(page.getByRole("link", { name: "Quên mật khẩu?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đăng nhập với Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đăng nhập SSO" })).toBeVisible();

  for (const { width, height, visualVisible } of [
    { width: 390, height: 844, visualVisible: false },
    { width: 768, height: 900, visualVisible: false },
    { width: 1024, height: 900, visualVisible: true },
    { width: 1440, height: 900, visualVisible: true },
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/register");
    if (visualVisible) {
      await expect(page.getByTestId("auth-visual")).toBeVisible();
    } else {
      await expect(page.getByTestId("auth-visual")).toBeHidden();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  }
});

test("đặt lại mật khẩu chặn mật khẩu chưa đạt policy", async ({ page }) => {
  await page.goto("/reset?token=reset-token");

  const password = page.getByLabel("Mật khẩu mới", { exact: true });
  const submit = page.getByRole("button", { name: "Đổi mật khẩu", exact: true });

  await expect(password).toBeVisible();
  await expect(page.getByText("Tối thiểu 8 ký tự, có chữ viết hoa, số và ký tự đặc biệt.")).toBeVisible();
  await password.fill("lowercase1!");
  await expect(submit).toBeDisabled();

  await password.fill("Abcdef1!");
  await expect(submit).toBeEnabled();
});
