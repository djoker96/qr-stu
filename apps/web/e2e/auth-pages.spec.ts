import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  if (process.env.QRSTU_AUTH_E2E === "1") await page.addInitScript(() => {
    window.turnstile = { render: (_container, options) => { setTimeout(() => options.callback("e2e-captcha"), 0); return "test-widget"; }, remove: () => {} };
  });
  await page.setExtraHTTPHeaders({ "accept-language": "vi" });
  await page.context().addCookies([{
    name: "NEXT_LOCALE",
    value: "vi",
    url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
  }]);
});

test("đăng ký hiển thị tiến độ chính sách mật khẩu và xác nhận mật khẩu", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/register");

  const email = page.getByLabel("Địa chỉ email ...", { exact: true });
  const password = page.getByLabel("Mật khẩu", { exact: true });
  const confirmPassword = page.getByLabel("Nhập lại mật khẩu ...", { exact: true });
  const submit = page.getByRole("button", { name: "Tạo tài khoản", exact: true });
  const googleSignup = page.getByRole("link", { name: "Đăng ký với Google" });

  await expect(submit).toBeDisabled();
  await expect(googleSignup).toHaveAttribute("href", /^\/api\/auth\/oauth\/google/);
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
      captchaToken: process.env.QRSTU_AUTH_E2E === "1" ? "e2e-captcha" : "dev",
      next: "/dashboard",
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, next: "/login" }) });
  });
  await submit.click();
  await expect(page).toHaveURL(/\/login$/);
});

test("auth pages preserve login actions and respond at each supported breakpoint", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");

  await expect(page.getByTestId("auth-visual")).toBeVisible();
  await expect(page.getByRole("link", { name: "Quên mật khẩu?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đăng nhập với Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đăng nhập SSO" })).toBeVisible();

  for (const { width, height, visualVisible } of [
    { width: 320, height: 720, visualVisible: false },
    { width: 390, height: 844, visualVisible: false },
    { width: 768, height: 900, visualVisible: false },
    { width: 1024, height: 900, visualVisible: true },
    { width: 1440, height: 900, visualVisible: true },
  ]) {
    await page.setViewportSize({ width, height });
    for (const route of ["/login", "/register"]) {
      await page.goto(route);
      const visual = page.getByTestId("auth-visual");
      if (visualVisible) {
        await expect(visual).toBeVisible();
        const visualX = await visual.evaluate((element) => element.getBoundingClientRect().left);
        const formX = await page.getByTestId("auth-form").evaluate((element) => element.getBoundingClientRect().left);
        if (route === "/login") {
          expect(visualX).toBeGreaterThan(formX);
        } else {
          expect(visualX).toBeLessThan(formX);
        }
      } else {
        await expect(visual).toBeHidden();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    }
  }
});

test("login panel loops can be paused and honor reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/login");

  const visual = page.getByTestId("auth-visual");
  const loopStates = () => visual.evaluate((element) => element.getAnimations({ subtree: true })
    .filter((animation) => animation.effect?.getComputedTiming().iterations === Infinity)
    .map((animation) => animation.playState));
  const backdropChanges = () => visual.locator("canvas").evaluate(async (element) => {
    const canvas = element as HTMLCanvasElement;
    const before = canvas.toDataURL();
    for (let frame = 0; frame < 5; frame++) {
      await new Promise(requestAnimationFrame);
    }
    return before !== canvas.toDataURL();
  });
  const pause = visual.getByRole("button", { name: "Tạm dừng hiệu ứng" });
  await expect.poll(loopStates).toEqual(["running"]);
  await expect.poll(backdropChanges).toBe(true);

  await pause.press("Enter");
  await expect.poll(loopStates).toEqual(["paused"]);
  await expect.poll(backdropChanges).toBe(false);

  await visual.getByRole("button", { name: "Tiếp tục hiệu ứng" }).press("Enter");
  await expect.poll(loopStates).toEqual(["running"]);
  await expect.poll(backdropChanges).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(pause).toBeHidden();
  await expect.poll(loopStates).toEqual([]);
  await expect.poll(backdropChanges).toBe(false);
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
