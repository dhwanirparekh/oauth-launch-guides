import { loadGuide } from "@/lib/store";
import { GuideView } from "@/components/GuideView";
import { LocalGuide } from "@/components/LocalGuide";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: PageProps<"/g/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const intent = typeof sp.intent === "string" ? sp.intent : "";
  const guide = await loadGuide(id);
  return guide ? <GuideView guide={guide} intent={intent} /> : <LocalGuide id={id} intent={intent} />;
}
