import basicSource from "@/lib/basic.json";
import extendedSource from "@/lib/extended.json";

const basicWords = basicSource.words.map((w) => w.toLowerCase());
const extendedWords = extendedSource.words.map((w) => w.toLowerCase());

export const basicDictionary = new Set(basicWords);
export const extendedDictionary = new Set(extendedWords);
