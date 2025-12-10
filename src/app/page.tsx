import { redirect } from "next/navigation";

export default function Home() {
  // Use permanent redirect to avoid issues
  redirect("/dashboard/new-agent");
}

