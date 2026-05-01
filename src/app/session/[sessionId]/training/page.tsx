import TierGameSelector from "@/components/training/TierGameSelector";

export default async function SessionTrainingPage({
  params
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  return (
    <main className="container">
      <p className="subtle" style={{ marginTop: "0.2rem" }}>Session ID: {sessionId}</p>
      <TierGameSelector />
    </main>
  );
}
