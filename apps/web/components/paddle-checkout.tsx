"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    Paddle?: {
      Environment?: { set(environment: "sandbox" | "production"): void };
      Initialize(options: { token: string }): void;
      Checkout: { open(options: { transactionId: string }): void };
    };
  }
}

export function PaddleCheckoutButton({
  transactionId,
  fallbackUrl,
  label,
}: {
  transactionId?: string;
  fallbackUrl?: string;
  label: string;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
    if (!token) return;
    const initialize = () => {
      if (!window.Paddle) return;
      const environment = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;
      if ((environment === "sandbox" || environment === "production") && window.Paddle.Environment) {
        window.Paddle.Environment.set(environment);
      }
      window.Paddle.Initialize({ token });
      setReady(true);
    };
    if (window.Paddle) {
      initialize();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.addEventListener("load", initialize, { once: true });
    document.head.appendChild(script);
    return () => script.removeEventListener("load", initialize);
  }, []);

  function open() {
    if (ready && transactionId && window.Paddle) {
      window.Paddle.Checkout.open({ transactionId });
    } else if (fallbackUrl) {
      window.location.assign(fallbackUrl);
    }
  }

  return (
    <Button className="w-full" onClick={open} disabled={!transactionId || (!ready && !fallbackUrl)}>
      {label}
    </Button>
  );
}
