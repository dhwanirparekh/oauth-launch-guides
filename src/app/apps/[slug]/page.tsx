import { notFound } from "next/navigation";
import { findApp } from "@/lib/catalog";
import { getLibraryGuide, libraryGuides } from "@/lib/guides";
import { GuideView } from "@/components/GuideView";
import { NoGuideYet } from "@/components/NoGuideYet";

export function generateStaticParams() {
  return Object.keys(libraryGuides).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/apps/[slug]">) {
  const { slug } = await params;
  const app = findApp(slug);
  return { title: `${app?.name ?? slug} OAuth setup guide · OAuth Launch Guide` };
}

export default async function Page({ params, searchParams }: PageProps<"/apps/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const intent = typeof sp.intent === "string" ? sp.intent : "";
  const guide = getLibraryGuide(slug);
  if (guide) return <GuideView guide={guide} intent={intent} />;
  const app = findApp(slug);
  if (!app) notFound();
  return <NoGuideYet app={app} />;
}
