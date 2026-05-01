const fs = require('fs');
const t = fs.readFileSync('./node_modules/zxcvbn/src/frequency_lists.coffee', 'utf8');
const m = t.match(/english_wikipedia:\s*\"([\s\S]*?)\"\s*\n\s*us_tv_and_film:/);
console.log('matched', !!m);
if (m) {
  const arr = m[1].split(',');
  console.log('count', arr.length);
  console.log(arr.slice(0, 30));
}
