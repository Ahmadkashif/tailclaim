import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/client/account-forms";
import { Site } from "@/app/site";
export const metadata: Metadata = { title: "Create account" };
export default function Page() {
  return <Site narrow><h1>Create your account</h1><SignUpForm /><p>Have an account? <Link href="/sign-in">Sign in</Link></p></Site>;
}
