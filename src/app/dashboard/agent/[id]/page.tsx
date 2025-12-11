import { AgentDashboardClient } from "./agent-dashboard-client";

export default function AgentDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <AgentDashboardClient params={params} />;
}
