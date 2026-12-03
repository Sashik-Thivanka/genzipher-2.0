import { expect, test } from "bun:test";
import { imageUrl } from "./images";

test("imageUrl", () => expect(imageUrl("sand", 1024, "height")).toBe("/textures/sand/1024/height.avif"));
