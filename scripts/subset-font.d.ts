declare module "subset-font" {
  /** Subset a font buffer to the characters in `text` (HarfBuzz, compiled to WebAssembly). */
  export default function subsetFont(
    font: Uint8Array,
    text: string,
    options?: { targetFormat?: "woff2" | "woff" | "truetype" | "sfnt" },
  ): Promise<Uint8Array>;
}
