import AIAgentCall from "@/components/aiagent/AIAgentCall";

export default function Home() {
  const appId = Number(process.env.NEXT_PUBLIC_ZEGO_APP_ID);
  const server = process.env.NEXT_PUBLIC_ZEGO_SERVER || '';

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-screen w-full max-w-3xl flex-col items-center justify-center py-16 px-8 bg-white dark:bg-black">
        <AIAgentCall appId={appId} server={server} />
      </main>
    </div>
  );
}
