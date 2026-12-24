// Generates an original, deterministic pixel landscape for the Xchange UI.
const fs = require('fs');
const path = require('path');
let seed = 5271;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const width = 180, height = 68;
const pixels = Array.from({ length: height }, () => Array(width).fill('#8fb9b0'));
function rect(x, y, w, h, color) {
  for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(height, y + h); yy++)
    for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(width, x + w); xx++) pixels[yy][xx] = color;
}
function pick(colors) { return colors[Math.floor(random() * colors.length)]; }
// Clear sky and stepped clouds.
for (let y = 0; y < 33; y++) for (let x = 0; x < width; x++)
  pixels[y][x] = y < 12 ? '#719e9e' : y < 22 ? '#90b8ad' : '#a8c7af';
for (const [x,y] of [[12,10],[55,5],[106,12],[149,6]]) {
  rect(x,y,20,2,'#c5d6bc'); rect(x+4,y-2,10,3,'#d4dfc8'); rect(x+13,y-1,5,2,'#d4dfc8');
}
function hills(base, amp, phase, colors) {
  for (let x = 0; x < width; x++) {
    const top = Math.round(base + amp * Math.sin(x / 15 + phase) + 2 * Math.sin(x / 6 + phase));
    for (let y = top; y < height; y++) pixels[y][x] = colors[0];
    for (let y = top; y < Math.min(height, top + 3); y++) pixels[y][x] = pick(colors.slice(1));
  }
}
hills(27, 7, 1, ['#698b75','#84a48a','#78987e']);
hills(34, 6, 3, ['#527755','#668b5e','#709765']);
function tree(x, y, scale) {
  const s = scale;
  rect(x+2*s,y-3*s,2*s,8*s,'#594432');
  rect(x+2*s,y-3*s,s,7*s,'#74573b');
  rect(x-2*s,y-8*s,10*s,5*s,'#345b39');
  rect(x-s,y-11*s,8*s,5*s,'#416b3d');
  rect(x+s,y-13*s,4*s,4*s,'#537c43');
  rect(x-2*s,y-8*s,8*s,2*s,'#608746');
  for (let i=0;i<12;i++) rect(x+(Math.floor(random()*8)-1)*s,y-(5+Math.floor(random()*6))*s,s,s,pick(['#507b3e','#638d47','#3d6438']));
}
for (let x=-3;x<width;x+=5+Math.floor(random()*5)) tree(x,37+Math.round(3*Math.sin(x/12)),1);
hills(46, 5, 1, ['#466840','#608a48','#70964d']);
// Exposed earth and a winding stepped footpath.
for (let x=0;x<width;x++) {
  const top = 51 + Math.round(3*Math.sin(x/14+2));
  for (let y=top;y<height;y++) pixels[y][x] = pick(['#604b35','#654e36','#6c5339','#58432f']);
  rect(x,top,1,3,pick(['#72964a','#638840','#799d4d']));
}
for (let y=45;y<height;y++) {
  const x = 110 + Math.round(13*Math.sin((y-44)/8));
  if (y < 56) rect(x,y,3+Math.floor((y-45)/3),1,pick(['#ae9567','#b59b6a','#a48c5e']));
}
for (const [x,y,s] of [[5,48,2],[24,46,2],[44,48,1],[145,48,2],[165,51,2],[153,43,1]]) tree(x,y,s);
// A small oak cabin, with stepped roof, window and doorway.
rect(77,42,21,12,'#694c32'); rect(78,43,17,10,'#a17b4c');
for(let y=44;y<53;y+=2) rect(78,y,17,1,'#85603b');
rect(95,43,4,10,'#765738'); rect(85,46,4,8,'#493326');
rect(79,46,4,4,'#4a372b'); rect(80,47,2,2,'#d4b871');
for(let i=0;i<6;i++) { rect(75+i*2,41-i,25-i*4,2,'#493326'); rect(76+i*2,40-i,23-i*4,1,'#926a43'); }
for(let i=0;i<180;i++) {
  const x=Math.floor(random()*width), y=55+Math.floor(random()*13);
  rect(x,y,1,1,pick(['#74583b','#806143','#53643a','#789348']));
}
// Compact horizontal runs keep the SVG lightweight and crisp at any scale.
const paths = new Map();
for(let y=0;y<height;y++) for(let x=0;x<width;) {
  const color=pixels[y][x]; let end=x+1;
  while(end<width && pixels[y][end]===color) end++;
  paths.set(color,(paths.get(color)||'')+`M${x} ${y}h${end-x}v1h-${end-x}z`); x=end;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">` +
  [...paths].map(([color,d])=>`<path fill="${color}" d="${d}"/>`).join('') + '</svg>\n';
const dir=path.join(__dirname,'..','public','world');
fs.mkdirSync(dir,{recursive:true}); fs.writeFileSync(path.join(dir,'overworld.svg'),svg);
// Small repeatable surface tiles for navigation and decorative panel edges.
function tile(name, base, shades, plank) {
  let shapes = `<rect width="32" height="32" fill="${base}"/>`;
  for (let i=0;i<150;i++) {
    const x=Math.floor(random()*32), y=Math.floor(random()*32);
    const w=plank ? 1+Math.floor(random()*6) : 1+Math.floor(random()*3);
    shapes += `<rect x="${x}" y="${y}" width="${Math.min(w,32-x)}" height="1" fill="${pick(shades)}"/>`;
  }
  if(plank) shapes += '<path fill="#302118" d="M0 0h32v2H0zM0 16h32v2H0zM9 2h2v14H9zM24 18h2v14h-2z"/>';
  fs.writeFileSync(path.join(dir,name+'.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">${shapes}</svg>\n`);
}
tile('oak','#493326',['#50392a','#573e2c','#443023'],true);
tile('stone','#85877d',['#797d73','#909187','#818579'],false);
tile('grass','#668844',['#74964a','#58783d','#7c9d50'],false);
