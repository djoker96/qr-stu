"use client";

import PublicQrWizard from "@/app/(app)/workspaces/[id]/qr/new/wizard";

/** Public entry point: show the complete wizard while keeping guest safeguards. */
export function HomeQrCreator() {
  return (
    <section
      id="tao-qr"
      aria-labelledby="home-qr-heading"
      className="overflow-hidden rounded-3xl border bg-card shadow-xl"
    >
      <PublicQrWizard workspaceId="" tier="free" publicMode />
    </section>
  );
}
