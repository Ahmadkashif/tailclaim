import type { PaymentRow } from "@/product/records";
import { api } from "@/server/api";
export const DELETE = api(({ ws, params }) => { const x = ws.data.remove<PaymentRow>("payment", params.id!, "That payment"); ws.record("payment.deleted", x.received_on, x); });
