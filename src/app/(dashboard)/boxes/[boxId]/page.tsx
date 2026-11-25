import { Suspense } from "react";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { BoxDetail } from "@/features/monitoring/components/box-detail";

type Params = PageProps<"/boxes/[boxId]">["params"];

/** Params are request-time data, so they are read inside a Suspense boundary (Next.js 16). */
async function BoxDetailRoute({ params }: { params: Params }) {
  const { boxId } = await params;
  return <BoxDetail boxId={decodeURIComponent(boxId)} />;
}

export default function BoxDetailPage({ params }: PageProps<"/boxes/[boxId]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
      <BoxDetailRoute params={params} />
    </Suspense>
  );
}
