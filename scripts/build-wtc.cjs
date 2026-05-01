const fs = require("fs");
const path = require("path");

const ctw = JSON.parse(
  fs.readFileSync("src/data/categories/categoryToWords.json", "utf8")
);

// Multi-category overrides (words that belong to more than one category)
const multi = {
  chicken:   ["animals","foods"],
  fish:      ["animals","foods"],
  salmon:    ["animals","foods"],
  tuna:      ["animals","foods"],
  crab:      ["animals","foods"],
  lobster:   ["animals","foods"],
  duck:      ["animals","foods"],
  turkey:    ["animals","foods"],
  lamb:      ["animals","foods"],
  orange:    ["foods","colors"],
  cream:     ["foods","colors"],
  peach:     ["foods","colors"],
  olive:     ["foods","colors"],
  chest:     ["body_parts","furniture"]
};

const wtc = {};
for (const [cat, words] of Object.entries(ctw)) {
  for (const word of words) {
    if (!wtc[word]) wtc[word] = [];
    if (!wtc[word].includes(cat)) wtc[word].push(cat);
  }
}

// Apply multi-category overrides
for (const [word, cats] of Object.entries(multi)) {
  wtc[word] = cats;
}

// Sort keys alphabetically
const sorted = Object.fromEntries(
  Object.entries(wtc).sort(([a], [b]) => a.localeCompare(b))
);

fs.writeFileSync(
  path.join("src/data/categories/wordToCategories.json"),
  JSON.stringify(sorted, null, 2) + "\n"
);

const count = Object.keys(sorted).length;
console.log("wordToCategories entries:", count);

// Verify multi-category words
for (const word of Object.keys(multi)) {
  console.log(word, "->", sorted[word]);
}
