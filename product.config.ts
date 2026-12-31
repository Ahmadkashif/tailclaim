/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "TailClaim",
  /** Short, lower case. Used for cookies and file names. */
  slug: "tailclaim",
  port: 5238,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 3, storageMb: 200, principals: 5, orders: 5000 } } as Plan,
  plans: [
    { id: "solo", name: "Solo", monthly: 39, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SOLO", limits: { members: 2, storageMb: 2000, principals: 10, orders: 25000 } },
    { id: "agency", name: "Agency", monthly: 79, currency: "USD", stripePriceEnv: "STRIPE_PRICE_AGENCY", limits: { members: 10, storageMb: 10000, principals: 60, orders: 250000 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};
