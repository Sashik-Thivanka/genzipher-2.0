import { parseRich } from "@/lib/rich";

/** Copy with the content's `**bold**` marks set bold. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((r, i) =>
        r.bold ? (
          <strong key={i} className="font-semibold text-primary">
            {r.text}
          </strong>
        ) : (
          r.text
        ),
      )}
    </>
  );
}
