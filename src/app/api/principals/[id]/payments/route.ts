import { z } from "zod";
import { Day, type PaymentRow, principal } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";

const Payment = z.object({ received_on: Day, amount: z.number().int().positive("Give an amount above zero").max(1e13), note: z.string().trim().max(500).default("") });
export const POST = api(async ({ ws, params, body }) => {
  const given = await body(Payment), p = principal(ws, params.id!);
  if (!p.ended_on) throw new Oops(400, "This line has not ended. Payments for it come on its statements.");
  if (given.received_on > today(ws)) throw new Oops(400, "That day has not come yet.");
  const row = ws.data.insert<PaymentRow>("payment", { ...given, principal_id: p.id });
  ws.record("payment.added", p.name, undefined, given);
  return { payment: { id: row.id } };
});
