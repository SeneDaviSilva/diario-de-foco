import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FocusView } from "@/features/timer/components/focus-view";

export const metadata: Metadata = {
  title: "Foco",
};

function FocusFallback() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Card className="mx-auto max-w-2xl">
        <CardContent className="flex flex-col items-center gap-6 py-12">
          <Skeleton className="h-10 w-60 rounded-full" />
          <Skeleton className="size-64 rounded-full" />
          <Skeleton className="h-12 w-44 rounded-xl" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function FocusPage() {
  return (
    <Suspense fallback={<FocusFallback />}>
      <FocusView />
    </Suspense>
  );
}
