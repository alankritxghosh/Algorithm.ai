import { BuildViewClient } from "./build-view-client";

export default function BuildPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <BuildViewClient params={params} />;
}

