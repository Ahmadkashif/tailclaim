import type { Near } from "@/engine/commission";
import { Act } from "./bits";

/** Names that look like one in the agreement. Nothing is checked at another rate before somebody answers. */
export function Ask({ id, names }: { id: string; names: (Near & { orders: number })[] }) {
  if (!names.length) return null;
  return <section className="note" aria-labelledby="names"><h3 id="names">{names.length === 1 ? "Settle one name first" : `Settle ${names.length} names first`}</h3><ul className="names">{names.map((n) => <li key={`${n.what}${n.name}`}><p>Is <b>{n.name}</b> the same {n.what} as <b>{n.as}</b> in the agreement? {n.orders === 1 ? "One order waits" : `${n.orders} orders wait`} for the answer.</p><p className="row"><Act path={`/api/principals/${id}/names`} body={{ what: n.what, name: n.name, same: true, as: n.as }} of={n.name}>Yes, the same</Act><Act quiet path={`/api/principals/${id}/names`} body={{ what: n.what, name: n.name, same: false }} of={n.name}>No, another one</Act></p></li>)}</ul></section>;
}
