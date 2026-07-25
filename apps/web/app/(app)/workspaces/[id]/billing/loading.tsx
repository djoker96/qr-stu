import PageSkeleton from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton stats={3} chart={false} rows={5} maxWidth={1100} />;
}
