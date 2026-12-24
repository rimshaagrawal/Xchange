export type WorldIconName = 'block' | 'emerald' | 'book' | 'chest' | 'map' | 'crystal' | 'tree' | 'swords';

// Original pixel illustrations. Each character represents one square pixel.
const sprites: Record<WorldIconName, string[]> = {
  block: [
    '.....aa.....','...aabbaa...','.aabbbbbbaa.','abbbccbbbbaa',
    'aadddddddeaa','.adddddeeea.','..afffefea..','..afffeeea..',
    '..afffeeea..','...affe ea...'.replace(' ','e'),'....aaaa....','............'
  ],
  emerald: [
    '....aaaa....','...abbbba...','..abbccdda..','.abbccdddea.',
    'abbccdddeea.','abccdddeeea.','aaccdddeeea.','.aadddeeea..',
    '..addeeea...','...aeeea....','....aaa.....','............'
  ],
  book: [
    '.aaaaaaaaaa.','.abbbbbbbba.','.abccccccca.','.abddddddda.',
    '.abccccccca.','.abddddddda.','.abccccccca.','.abddddddda.',
    '.abccccccca.','.aeeeeeeefa.','.aaaaaaaaaa.','............'
  ],
  chest: [
    '..aaaaaaaa..','.abbbbbbbba.','abccccccccba','abddddddddba',
    'aabbbbbbbbaa','aeeefggeeeea','aeeefggeeeea','aeeehhheeeea',
    'aeeeeeeeeeea','aeeeeeeeeeea','.aaaaaaaaaa.','............'
  ],
  map: [
    '.aaaaaaaaaa.','.abbbbbbbba.','.abccbbbcca.','.abbccbbcca.',
    '.abbbccbbba.','.abbbdddbba.','.abbdbcc dba.'.replace(' ',''),'.abbdbbccda.',
    '.abbbdddbba.','.abbbbbbbba.','.aaaaaaaaaa.','............'
  ],
  crystal: [
    '.....aa.....','....abba....','...abcbba...','..abbccdda..',
    '..abbccdda..','..abbdddda..','...abddda...','...abddda...',
    '..aabdda....','..aeedda....','...aaaa.....','............'
  ],
  tree: [
    '....aaaa....','...abbbba...','..abbccdda..','.abbccdddea.',
    'abbccdddeea.','abccdddeeea.','aaccdddeeea.','.aaadddeea..',
    '....aff a....'.replace(' ',''),'....affa....','....aaaa....','............'
  ],
  swords: [
    '.aa......aa.','.aba....aba.','..aba..aba..','...abaaba...',
    '....abba....','.....aa.....','....abba....','...abaaba...',
    '..aaa..aaa..','.afa....afa.','aa........aa','............'
  ]
};

const palettes: Record<WorldIconName, Record<string, string>> = {
  block: { a:'#34432d', b:'#90ba59', c:'#b5d477', d:'#61833e', e:'#4c6534', f:'#98724b' },
  emerald: { a:'#214e36', b:'#83d889', c:'#b8ed9c', d:'#48a861', e:'#28774d' },
  book: { a:'#50372c', b:'#96633e', c:'#e6c67f', d:'#c69a5d', e:'#e8d9a8', f:'#926c48' },
  chest: { a:'#4b3526', b:'#92603a', c:'#c5904a', d:'#a4743b', e:'#a97639', f:'#68452a', g:'#e6c77b', h:'#bd9a56' },
  map: { a:'#72543b', b:'#e1c88c', c:'#8ca56c', d:'#ad8251' },
  crystal: { a:'#49335f', b:'#c1a0e9', c:'#e4caff', d:'#8862b6', e:'#74529c' },
  tree: { a:'#34492c', b:'#6b9447', c:'#91b656', d:'#52773a', e:'#456534', f:'#795638' },
  swords: { a:'#49544c', b:'#c3d3c1', f:'#956743' }
};

export function WorldIcon({ name, size = 28 }: { name: WorldIconName; size?: number }) {
  const palette = palettes[name];
  return <svg className="world-icon" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
    {sprites[name].flatMap((row, y) => [...row].map((pixel, x) => palette[pixel]
      ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={palette[pixel]} /> : null))}
  </svg>;
}
