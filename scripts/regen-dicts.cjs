const fs = require('fs');
const path = require('path');

const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');

const hardLetterSeed = [
  'quality','quarter','queen','query','question','quick','quiet','quite','quote','quota','queue','quiz','quilt','quit','quantity',
  'xray','xrays','xmas','xylophone','xylophones','xerox','xeroxed','xeroxes','xenial','xenia',
  'zebra','zebras','zero','zeros','zone','zones','zoo','zoos','zoom','zooms','zinc','zip','zips','zipper','zippers','zesty','zeal'
];

const properLike = new Set([
  'john','michael','david','james','robert','william','mary','maria','linda','jennifer','susan','thomas','daniel','paul','mark','donald','george','kenneth','steven','edward','brian','ronald','anthony','kevin','jason','matthew','gary','timothy','jose','larry','jeffrey','frank','scott','eric','stephen','andrew','raymond','gregory','joshua','jerry','dennis','walter','patrick','peter','harold','douglas','henry','carl','arthur','ryan','roger','joe','juan','jack','albert'
]);

const bannedWords = new Set([
  'fuck','fucking','fucker','fucked','shit','shitty','bitch','bitches','ass','asshole','assholes','bastard','bastards','nigger','nigga','slut','whore','cunt','dick','penis','pussy','porn','sex','sexy','rape','raped','rapist'
  ,'xbox','xinjiang'
]);

const bannedSub = ['phage', 'myrrh', 'qoph', 'zym', 'xanth', 'pyrid', 'benz'];

function isWord(w, min, max) {
  const isRomanNumeral = /^[ivxlcdm]+$/.test(w);
  return (
    /^[a-z]+$/.test(w) &&
    w.length >= min &&
    w.length <= max &&
    !isRomanNumeral &&
    !properLike.has(w) &&
    !bannedWords.has(w) &&
    !bannedSub.some((s) => w.includes(s)) &&
    /[aeiouy]/.test(w) &&
    !/(.)\1\1\1/.test(w) &&
    !/[bcdfghjklmnpqrstvwxyz]{5}/.test(w)
  );
}

function unique(arr) {
  return [...new Set(arr)];
}

function byLetter(arr) {
  const out = {};
  for (const l of letters) out[l] = arr.filter((w) => w[0] === l);
  return out;
}

function pickBalanced(candidates, target, minPerLetter) {
  const groups = byLetter(candidates);
  const out = [];
  const used = new Set();

  for (const l of letters) {
    let c = 0;
    for (const w of groups[l]) {
      if (c >= minPerLetter || out.length >= target) break;
      if (!used.has(w)) {
        used.add(w);
        out.push(w);
        c += 1;
      }
    }
  }

  const idx = Object.fromEntries(letters.map((l) => [l, 0]));
  for (const l of letters) {
    while (idx[l] < groups[l].length && used.has(groups[l][idx[l]])) idx[l] += 1;
  }

  while (out.length < target) {
    let moved = false;
    for (const l of letters) {
      const arr = groups[l];
      while (idx[l] < arr.length && used.has(arr[idx[l]])) idx[l] += 1;
      if (idx[l] < arr.length && out.length < target) {
        const w = arr[idx[l]++];
        if (!used.has(w)) {
          used.add(w);
          out.push(w);
          moved = true;
        }
      }
    }
    if (!moved) break;
  }

  return out;
}

function countInitials(arr) {
  const m = {};
  for (const w of arr) m[w[0]] = (m[w[0]] || 0) + 1;
  return m;
}

const rwText = fs.readFileSync('./node_modules/random-words/index.js', 'utf8');
const rwMatch = rwText.match(/export const wordList = \[(.*?)\]\s*;/s);
if (!rwMatch) throw new Error('random-words list not found');
const rwWords = [...rwMatch[1].matchAll(/"([a-zA-Z]+)"/g)].map((x) => x[1].toLowerCase());

const zxText = fs.readFileSync('./node_modules/zxcvbn/src/frequency_lists.coffee', 'utf8');
const wikiStart = zxText.indexOf('english_wikipedia: "');
const wikiEnd = zxText.indexOf('\n  female_names:', wikiStart);
if (wikiStart < 0 || wikiEnd < 0) throw new Error('english_wikipedia list not found');
const rawWiki = zxText.slice(wikiStart + 'english_wikipedia: "'.length, wikiEnd).replace(/",\s*$/, '');
const wikiWords = rawWiki.split(',').map((w) => w.trim().toLowerCase());

const basicRW = unique(rwWords.filter((w) => isWord(w, 3, 10)));
const basicWiki = unique(wikiWords.slice(0, 12000).filter((w) => isWord(w, 3, 10)));
const extendedWiki = unique(wikiWords.slice(0, 50000).filter((w) => isWord(w, 3, 12)));
const hardWords = unique(hardLetterSeed.filter((w) => isWord(w, 3, 12)));

const basicPriority = unique([...hardWords, ...basicRW, ...basicWiki]);
const extendedPriority = unique([...hardWords, ...basicRW, ...extendedWiki]);

let basic = pickBalanced(basicPriority, 1000, 14);
let extended = pickBalanced(extendedPriority, 4000, 45);

const extSet = new Set(extended);
for (const w of basic) extSet.add(w);
extended = [...extSet];
if (extended.length > 4000) extended = extended.slice(0, 4000);

fs.writeFileSync(path.join('src/lib/basic.json'), JSON.stringify({ words: basic }, null, 2) + '\n');
fs.writeFileSync(path.join('src/lib/extended.json'), JSON.stringify({ words: extended }, null, 2) + '\n');

console.log('basic', basic.length, countInitials(basic));
console.log('extended', extended.length, countInitials(extended));
