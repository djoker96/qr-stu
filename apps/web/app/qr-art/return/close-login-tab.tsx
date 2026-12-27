"use client";

import { useEffect } from "react";

// Sign in in a separate tab so the image stays in the original tab's memory.
// Browsers that do not permit this will leave the return instructions visible.
export function CloseLoginTab() {
  useEffect(() => { window.close(); }, []);
  return null;
}
