import { Feed } from "@/components/Feed";
import { Splash } from "@/components/Welcome";

export default async function Home({ searchParams }: PageProps<"/">) {
  const p = (await searchParams).p;
  return (
    <>
      {/* Mounted here, outside the feed's own states, so it shows once per launch and isn't remounted. */}
      <Splash />
      <Feed initialPaperId={typeof p === "string" ? p : undefined} />
    </>
  );
}
