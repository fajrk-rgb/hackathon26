import { session } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Login, Workspace } from "@/components/workspace";
export default async function Page({
  params,
}: {
  params: Promise<{ view: string }>;
}) {
  const { view } = await params;
  const user = await session();
  const path = user ? user.role.toLowerCase() : "login";
  if (view !== path) redirect("/" + path);
  return user ? <Workspace account={user} /> : <Login />;
}
