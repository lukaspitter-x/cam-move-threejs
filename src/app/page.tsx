import { Header } from "@/components/header";
import { Pipeline } from "@/components/pipeline";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 flex-col">
        <Pipeline />
      </main>
    </div>
  );
}
