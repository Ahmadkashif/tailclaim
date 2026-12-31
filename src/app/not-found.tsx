import Link from "next/link";
import { Site } from "@/app/site";
export default function NotFound() {
  return <Site narrow><h1>This page does not exist</h1><p><Link href="/">Go to the home page</Link></p></Site>;
}
