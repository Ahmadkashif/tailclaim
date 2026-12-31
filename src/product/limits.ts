import { scoped } from "../server/scoped.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  principals: (id) => scoped(id).count("principal"),
  orders: (id) => scoped(id).count("sales_order"),
};
