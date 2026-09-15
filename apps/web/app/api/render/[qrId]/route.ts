export const dynamic = "force-dynamic";

/** Keep legacy landing URLs working while enforcing the shared public QR gate. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ qrId: string }> },
) {
  const { qrId } = await params;
  const destination = new URL(`/p/${encodeURIComponent(qrId)}`, req.url);
  return new Response(null, {
    status: 307,
    headers: {
      location: destination.href,
      "cache-control": "private, no-store",
    },
  });
}
