import { site, type ChapterId } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { Fraction } from "@/components/ui/Fraction";
import { RichText } from "@/components/ui/RichText";
import { CHAPTER_COUNT } from "@/components/ui/SectionHeading";

type Props = { id: ChapterId; index: number; heading: string; paragraphs: readonly string[] };

/**
 * A chapter carved on a stela beside the avenue of sphinxes. The heading and
 * paragraphs are the stela's carving; this copy stays in the page for screen
 * readers and the no-WebGL path, and holds the camera on the stone while it
 * is read (data-chapter-hold).
 */
function TabletChapter({ id, index, heading, paragraphs }: Props) {
  return (
    <Chapter id={id} index={index} veil="right" hold={1.2} className="flex min-h-[150svh] items-center py-[16vh]">
      <div data-chapter-anchor className="shell relative flex justify-end">
        <CarvedCopy id={id} className="max-w-[38rem]">
          <Fraction current={index} total={CHAPTER_COUNT} />
          <h2 id={`${id}-title`} className="display mt-5 text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.08] text-primary">
            {heading}
          </h2>
          {paragraphs.map((p) => (
            <p key={p.slice(0, 24)} className="mt-6 text-base leading-[1.65] text-secondary">
              <RichText text={p} />
            </p>
          ))}
        </CarvedCopy>
      </div>
    </Chapter>
  );
}

/** Chapter 1: About GenZipher 2.0, on the first stela. */
export function About() {
  return <TabletChapter id="about" index={1} heading={site.about.heading} paragraphs={site.about.paragraphs} />;
}

/** Chapter 2: the CSSL GenZ Chapter of UCSC, on the second stela. */
export function ChapterInfo() {
  return <TabletChapter id="chapter" index={2} heading={site.chapter.heading} paragraphs={site.chapter.paragraphs} />;
}
