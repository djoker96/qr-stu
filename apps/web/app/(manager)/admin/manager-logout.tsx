"use client";

export function ManagerLogout({ loginHref }: { loginHref: string }) {
  return <button type="button" className="mt-3 text-sm text-muted-foreground underline hover:text-foreground"
    onClick={async () => {
      await fetch("/api/manager/auth/logout", { method: "POST" });
      window.location.assign(loginHref);
    }}>Đăng xuất</button>;
}
