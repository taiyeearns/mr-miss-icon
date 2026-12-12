import { Suspense } from "react";
import VoteCallbackClient from "@/components/VoteCallbackClient";

export default function VoteCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-black pt-32 pb-24 text-white">
          <div className="mx-auto max-w-[680px] px-6 text-center text-sm text-muted-d">
            Verifying Paystack payment...
          </div>
        </main>
      }
    >
      <VoteCallbackClient />
    </Suspense>
  );
}
