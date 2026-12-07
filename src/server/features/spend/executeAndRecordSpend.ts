import type { BillingCustomerContext } from "@/server/billing/subscription";
import type { CreditFeature } from "@/shared/billing-credit-features";
import {
  DataforseoChargedTaskError,
  type DataforseoApiCallCost,
  type DataforseoApiResponse,
} from "@/server/lib/dataforseo/envelope";
import type * as SpendServiceModule from "@/server/features/spend/services/SpendService";

// Lazily loaded: a static import would pull `@/db` (and the Cloudflare `env`
// binding it reads at module scope) into the DataForSEO client's eager graph,
// breaking consumers that only want the client. One shared promise, so a batch
// of concurrent calls imports it once.
let spendService: Promise<typeof SpendServiceModule> | undefined;
const loadSpendService = () =>
  (spendService ??= import("@/server/features/spend/services/SpendService"));

/**
 * Self-hosted has no credit ledger, but each call still spends real money on
 * the operator's own DataForSEO account. Record it rather than discarding the
 * cost, so a drained balance can be explained. recordDataforseoSpend never
 * throws, so awaiting it cannot fail a call the user already paid for.
 */
export async function executeAndRecordSpend<T>(
  customer: BillingCustomerContext,
  execute: () => Promise<DataforseoApiResponse<T>>,
  creditFeature: CreditFeature,
  subject: string | null,
): Promise<T> {
  const { recordDataforseoSpend } = await loadSpendService();
  const record = async (
    billing: DataforseoApiCallCost,
    outcome?: "charged_failure",
  ) => {
    await recordDataforseoSpend({
      billing,
      creditFeature,
      subject,
      organizationId: customer.organizationId,
      projectId: customer.projectId,
      outcome,
    });
  };
  try {
    const result = await execute();
    await record(result.billing);
    return result.data;
  } catch (error) {
    // Billed-then-failed calls are the ones most worth seeing: they cost money
    // and returned nothing.
    if (error instanceof DataforseoChargedTaskError) {
      await record(error.billing, "charged_failure");
    }
    throw error;
  }
}

/** A self-hosted batch: every call runs and records its own spend. */
export function executeAndRecordSpendBatch<T>(
  customer: BillingCustomerContext,
  executes: Array<() => Promise<DataforseoApiResponse<T>>>,
  creditFeature: CreditFeature,
  subjects: Array<string | null>,
): Promise<PromiseSettledResult<T>[]> {
  return Promise.allSettled(
    executes.map((execute, index) =>
      executeAndRecordSpend(
        customer,
        execute,
        creditFeature,
        subjects[index] ?? null,
      ),
    ),
  );
}
