import type { Metadata } from "next";
import { history } from "@/server/audit";
import { nice } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, zoneOf } from "@/server/zone";

export const metadata: Metadata = { title: "History" };

const PLAIN: Record<string, string> = { "workspace.zone": "Time zone changed", "statement.checked": "Statement checked and saved", "short.asked": "Asked about it", "short.settled": "Marked as settled", "short.dropped": "Let go", "name.same": "Name settled: the same", "name.other": "Name settled: another one", "name.undone": "Name open again", "short.undone": "Mark taken back", "claim.in": "Counted in the claim", "claim.out": "Left out of the claim", "claim.undone": "Decision taken back", "line.ended": "End of the line entered or changed", "line.reopened": "Line opened again", "principal.changed": "Agreement changed" };
const say = (action: string) => { const s = PLAIN[action] ?? action.replace(".", " ").replaceAll("_", " "); return s[0]!.toUpperCase() + s.slice(1); };

export default async function Page() {
  const ws = await pageWorkspace(), time = new Intl.DateTimeFormat("en-US", { timeZone: zoneOf(ws).zone, hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes in this workspace. The full record is in the export.</p>
      <div className="sheet scroll"><table><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th></tr></thead><tbody>{history(ws.id, { count: 200 }).sort((a, b) => b.at.localeCompare(a.at)).map((h) => (
        <tr key={h.id}><td><time dateTime={h.at}>{nice(dayOf(ws, h.at))}</time><br /><small>{time.format(new Date(h.at))}</small></td><td>{h.user_name}</td><td>{say(h.action)}{h.subject && <><br /><small>{/^\d{4}-\d{2}-\d{2}$/.test(h.subject) ? nice(h.subject) : h.subject}</small></>}</td></tr>
      ))}</tbody></table></div>
    </>
  );
}
