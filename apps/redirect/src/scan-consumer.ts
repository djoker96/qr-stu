import type { Db } from "@qr/db";
import { processScanEnvelopes, type ScanEvent } from "@qr/qr-core";

// Compatibility wrapper for local integration tests and non-Queue consumers.
export async function processScanEvents(db: Db, events: ScanEvent[]): Promise<void> {
  await processScanEnvelopes(db, events.map((event) => ({
    messageId: `legacy-${crypto.randomUUID()}`,
    event,
  })));
}
