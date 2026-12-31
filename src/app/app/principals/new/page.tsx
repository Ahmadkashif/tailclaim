import type { Metadata } from "next";
import { PrincipalForm } from "@/client/principal-form";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Add a principal" };
export default async function Page() { await pageWorkspace(); return <><h1>Add a principal</h1><p className="lead">Have the agreement beside you. You can change all of this later, and every sum follows.</p><PrincipalForm /></>; }
