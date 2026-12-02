/**
 * `*word*` (or `*two words*`) marks the Cabin Italic accent the design
 * system gives one word in a headline. Returns each word without the markers
 * and whether it is accented.
 */
export function parseAccents(text: string) {
  let open = false;
  return text.split(" ").map((raw) => {
    const starts = raw.startsWith("*");
    const word = raw.replace(/^\*|\*(?=[.,!?;:]?$)/g, "");
    const accent = open || starts;
    if (starts) open = true;
    if (/\*[.,!?;:]?$/.test(raw)) open = false;
    return { word, accent };
  });
}
