import { desert, moonSquare, valleyDistance, wetland } from './land.js';

const entries = [
  { id: 0, region: 'forest', name: 'Pip', voice: 'en-US-AriaNeural', text: 'Morning! The canopy breeze feels lovely today.' },
  { id: 1, region: 'forest', name: 'Bramble', voice: 'en-GB-LibbyNeural', text: 'Try the lantern by Dewdrop House after dusk.' },
  { id: 2, region: 'forest', name: 'Lira', voice: 'en-US-JennyNeural', text: 'Starlight Hall has the clearest sky view.' },
  { id: 3, region: 'forest', name: 'Moss', voice: 'en-AU-NatashaNeural', text: 'The Great Tree smells like rain and cedar.' },
  { id: 4, region: 'moon', name: 'Spore', voice: 'en-GB-SoniaNeural', text: 'Listen, the rainbow waterfall sings all day.' },
  { id: 5, region: 'moon', name: 'Luma', voice: 'en-US-AnaNeural', text: 'Mother Mooncap glows brightest after nightfall.' },
  { id: 6, region: 'moon', name: 'Fern', voice: 'en-US-AriaNeural', text: 'Watch your step on the mossy creek bridges!' },
  { id: 7, region: 'moon', name: 'Milo', voice: 'en-GB-LibbyNeural', text: 'Warm tea is always steeping in Mooncap Square.' },
  { id: 8, region: 'desert', name: 'Sol', voice: 'en-US-JennyNeural', text: 'The red mesas shine like gold at sunset.' },
  { id: 9, region: 'desert', name: 'Cinder', voice: 'en-AU-NatashaNeural', text: 'Visit Mesa Sun Garden up on the ridge!' },
  { id: 10, region: 'desert', name: 'Agave', voice: 'en-US-AriaNeural', text: 'Desert blossoms open wide in the warm breeze.' },
  { id: 11, region: 'desert', name: 'Dune', voice: 'en-GB-SoniaNeural', text: 'Red Rock Council has the best canyon view.' },
  { id: 12, region: 'wetland', name: 'Ripple', voice: 'en-GB-LibbyNeural', text: 'Every island waterfall feeds the quiet lake below.' },
  { id: 13, region: 'wetland', name: 'Lotus', voice: 'en-US-AnaNeural', text: 'Rest on a flower cushion in the meditation halls.' },
  { id: 14, region: 'wetland', name: 'Mist', voice: 'en-US-AriaNeural', text: 'The clouds drift right through Lotus Exchange.' },
  { id: 15, region: 'wetland', name: 'Wisp', voice: 'en-GB-SoniaNeural', text: 'Up here, you can hear the whole lake breathe.' },
  { id: 16, region: 'valley', name: 'Petal', voice: 'en-US-JennyNeural', text: 'Catch the crystal cart for a full garden loop!' },
  { id: 17, region: 'valley', name: 'Lyra', voice: 'en-AU-NatashaNeural', text: "Tonight's concert starts at Starbloom Hall." },
  { id: 18, region: 'valley', name: 'Bloom', voice: 'en-US-AnaNeural', text: 'The peach blossoms smell sweetest near the hill.' },
  { id: 19, region: 'valley', name: 'Clover', voice: 'en-GB-LibbyNeural', text: 'Blossom Assembly Hall looks out over every garden.' }
];

export const elfDialogue = entries.map(entry => ({
  ...entry,
  file: new URL(`../asset/voices/elf-${String(entry.id).padStart(2, '0')}.mp3`, import.meta.url).href
}));

const byRegion = new Map();
for (const entry of elfDialogue) {
  if (!byRegion.has(entry.region)) byRegion.set(entry.region, []);
  byRegion.get(entry.region).push(entry);
}

export function elfRegion(x, z) {
  if (valleyDistance(x, z) < 80) return 'valley';
  if (desert(x, z) > .5) return 'desert';
  if (wetland(x, z) > .5) return 'wetland';
  if (Math.hypot(x - moonSquare[0], z - moonSquare[2] + 19) < 42) return 'moon';
  return 'forest';
}

export function elfProfile(x, z, index = 0) {
  const pool = byRegion.get(elfRegion(x, z)) ?? byRegion.get('forest');
  const seed = Math.abs(Math.round(x * 7 + z * 13) + index);
  const { id, region, name, text, file } = pool[seed % pool.length];
  return { id, region, name, text, file };
}
