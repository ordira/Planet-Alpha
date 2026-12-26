import { desert, moonSquare, valleyDistance, wetland } from './land.js';

// Town voice styles:
// - forest (Dewdrop / Heartwood): natural, warm forest-folk tone (rate -2%..+2%, gentle pitch)
// - moon (Mushroom Village): cute, cozy, playful tone (higher bright pitch, light pace)
// - desert (Saguaro Red Rock): steady, calm, grounded tone (slower pace, deeper warm pitch)
// - wetland (Sky Lakes): ethereal, slow, airy tone (slow pace, soft drifting pitch)
// - valley (Flower Fairy Valley): cheerful, lively, bright tone (faster upbeat pace, sparkling pitch)
//
// Each entry has a unique dialogue line tailored to its exact area's role, city lore,
// friendship links between elves, or gentle forest-metaphor lessons for kids.
// No time-specific greetings ("morning", "evening", "tonight") since lighting shifts dynamically.

const entries = [
  // ======================== DEWDROP / HEARTWOOD (29 elves) ========================
  // dew-village (5) — Dewdrop Village
  { id: 0, zone: 'dew-village', region: 'forest', gender: 'female', name: 'Pip', voice: 'en-IE-EmilyNeural', rate: '+0%', pitch: '+3Hz',
    text: 'Good day! Dewdrop House keeps our forest lantern warm for every traveler.' },
  { id: 1, zone: 'dew-village', region: 'forest', gender: 'male', name: 'Alder', voice: 'en-IE-ConnorNeural', rate: '-1%', pitch: '-2Hz',
    text: 'Every big tree begins as one tiny seed that never rushes growing.' },
  { id: 2, zone: 'dew-village', region: 'forest', gender: 'child', name: 'Sprout', voice: 'en-US-AnaNeural', rate: '+2%', pitch: '+5Hz',
    text: 'My friend Bramble helps me water the ferns by Pearl Dome.' },
  { id: 3, zone: 'dew-village', region: 'forest', gender: 'female', name: 'Hazel', voice: 'en-NZ-MollyNeural', rate: '-2%', pitch: '+2Hz',
    text: 'Our village grew around the Great Tree so neighbors share its shade.' },
  { id: 4, zone: 'dew-village', region: 'forest', gender: 'male', name: 'Rowan', voice: 'en-GB-OliverNeural', rate: '-1%', pitch: '-3Hz',
    text: 'Walk gently on mossy roots, and the whole forest feels calm.' },

  // leaf-market (4) — Leaf Market
  { id: 5, zone: 'leaf-market', region: 'forest', gender: 'male', name: 'Bramble', voice: 'en-CA-LiamNeural', rate: '+1%', pitch: '-1Hz',
    text: 'Good day! Leaf Market trades berries, tea leaves, and smiles from everywhere.' },
  { id: 6, zone: 'leaf-market', region: 'forest', gender: 'female', name: 'Honey', voice: 'en-CA-ClaraNeural', rate: '+0%', pitch: '+3Hz',
    text: 'Sharing a sweet peach makes it taste twice as good as eating alone.' },
  { id: 7, zone: 'leaf-market', region: 'forest', gender: 'child', name: 'Berry', voice: 'en-US-AnaNeural', rate: '+3%', pitch: '+7Hz',
    text: 'Peach Cottage keeps the tiny jam jars stacked up super neat!' },
  { id: 8, zone: 'leaf-market', region: 'forest', gender: 'female', name: 'Clove', voice: 'en-GB-HollieNeural', rate: '-2%', pitch: '+2Hz',
    text: 'Listen to Moondew Creek nearby whenever your thoughts feel busy.' },

  // canopy-council (4) — Canopy Council
  { id: 9, zone: 'canopy-council', region: 'forest', gender: 'male', name: 'Cedar', voice: 'en-GB-OliverNeural', rate: '-3%', pitch: '-4Hz',
    text: 'Up here in Canopy Council, every voice gets heard around the table.' },
  { id: 10, zone: 'canopy-council', region: 'forest', gender: 'female', name: 'Sycamore', voice: 'en-IE-EmilyNeural', rate: '-2%', pitch: '+1Hz',
    text: 'Strong branches bend together in the wind instead of pushing apart.' },
  { id: 11, zone: 'canopy-council', region: 'forest', gender: 'male', name: 'Oak', voice: 'en-NZ-MitchellNeural', rate: '-2%', pitch: '-3Hz',
    text: 'Our forest council sends friendship rays from C1 to four distant towns.' },
  { id: 12, zone: 'canopy-council', region: 'forest', gender: 'child', name: 'Twig', voice: 'en-IE-ConnorNeural', rate: '+2%', pitch: '+8Hz',
    text: 'Try all four council chairs inside the dome and pick your favorite view!' },

  // dew-square (4) — Dewdrop Square
  { id: 13, zone: 'dew-square', region: 'forest', gender: 'female', name: 'Willow', voice: 'en-NZ-MollyNeural', rate: '-1%', pitch: '+3Hz',
    text: 'Good day! Dewdrop Square has a cozy library, market, and flower house.' },
  { id: 14, zone: 'dew-square', region: 'forest', gender: 'male', name: 'Birch', voice: 'en-CA-LiamNeural', rate: '+0%', pitch: '-2Hz',
    text: 'Just like squirrels save acorns, little good habits help you later.' },
  { id: 15, zone: 'dew-square', region: 'forest', gender: 'child', name: 'Dew', voice: 'en-US-AnaNeural', rate: '+2%', pitch: '+6Hz',
    text: 'I sit by the campfire here and hear stories from the wild woods.' },
  { id: 16, zone: 'dew-square', region: 'forest', gender: 'female', name: 'Ivy', voice: 'en-CA-ClaraNeural', rate: '-1%', pitch: '+2Hz',
    text: 'Stop by the Little Library and open a glowing book on the shelf.' },

  // starlight-hall (4) — Starlight Hall
  { id: 17, zone: 'starlight-hall', region: 'forest', gender: 'female', name: 'Lira', voice: 'en-GB-HollieNeural', rate: '-3%', pitch: '+2Hz',
    text: 'Starlight Hall holds our spinning orrery so everyone can watch the planets.' },
  { id: 18, zone: 'starlight-hall', region: 'forest', gender: 'male', name: 'Orion', voice: 'en-NZ-MitchellNeural', rate: '-2%', pitch: '-3Hz',
    text: 'Even when clouds hide the sky, the stars keep shining patiently above.' },
  { id: 19, zone: 'starlight-hall', region: 'forest', gender: 'child', name: 'Spark', voice: 'en-US-AnaNeural', rate: '+2%', pitch: '+6Hz',
    text: 'You can pause the spinning planets inside if you want a closer look!' },
  { id: 20, zone: 'starlight-hall', region: 'forest', gender: 'female', name: 'Vega', voice: 'en-IE-EmilyNeural', rate: '-1%', pitch: '+3Hz',
    text: 'Amber Orchard right below grows sweet fruit for our stargazing nights.' },

  // sun-garden (3) — Sun Garden
  { id: 21, zone: 'sun-garden', region: 'forest', gender: 'female', name: 'Solstice', voice: 'en-CA-ClaraNeural', rate: '-2%', pitch: '+3Hz',
    text: 'Sun Heart gathers warm light and shares it with every leaf below.' },
  { id: 22, zone: 'sun-garden', region: 'forest', gender: 'male', name: 'Linden', voice: 'en-IE-ConnorNeural', rate: '-1%', pitch: '-2Hz',
    text: 'Take the high bridge from here to visit Canopy Council across the boughs.' },
  { id: 23, zone: 'sun-garden', region: 'forest', gender: 'child', name: 'Ray', voice: 'en-CA-LiamNeural', rate: '+2%', pitch: '+9Hz',
    text: 'Sunflowers turn toward kindness the way they turn toward bright light.' },

  // wilds (3) — Thousand Leaves
  { id: 24, zone: 'wilds', region: 'forest', gender: 'male', name: 'Moss', voice: 'en-NZ-MitchellNeural', rate: '-2%', pitch: '-4Hz',
    text: 'Thousand Leaves is our quiet woodland camp where rabbits love the trail.' },
  { id: 25, zone: 'wilds', region: 'forest', gender: 'female', name: 'Thistle', voice: 'en-IE-EmilyNeural', rate: '-1%', pitch: '+2Hz',
    text: 'Quiet woods teach your ears to notice birdsong and drifting leaves.' },
  { id: 26, zone: 'wilds', region: 'forest', gender: 'child', name: 'Acorn', voice: 'en-US-AnaNeural', rate: '+1%', pitch: '+7Hz',
    text: 'Fern Cottage is my favorite place to hide from sudden forest rain.' },

  // first-bloom (2) — First Bloom
  { id: 27, zone: 'first-bloom', region: 'forest', gender: 'female', name: 'Blossom', voice: 'en-GB-HollieNeural', rate: '-1%', pitch: '+4Hz',
    text: 'Good day! First Bloom is where the very first giant flower opened here.' },
  { id: 28, zone: 'first-bloom', region: 'forest', gender: 'child', name: 'Seed', voice: 'en-US-AnaNeural', rate: '+2%', pitch: '+7Hz',
    text: 'Even a tiny bud can brighten a whole valley when it dares to open.' },

  // ======================== MUSHROOM VILLAGE (20 elves) ========================
  // moon-village (5) — Mooncap House / Spore Dome
  { id: 29, zone: 'moon-village', region: 'moon', gender: 'child', name: 'Spore', voice: 'en-US-AnaNeural', rate: '+3%', pitch: '+14Hz',
    text: 'Good day! Our purple mushroom roofs glow softly like sleepy little lanterns.' },
  { id: 30, zone: 'moon-village', region: 'moon', gender: 'female', name: 'Mochi', voice: 'en-SG-LunaNeural', rate: '+2%', pitch: '+12Hz',
    text: 'Spore Dome stores twinkling dust that floats up from the cool spring.' },
  { id: 31, zone: 'moon-village', region: 'moon', gender: 'male', name: 'Puff', voice: 'en-IE-ConnorNeural', rate: '+2%', pitch: '+10Hz',
    text: 'Little mushrooms grow in cozy circles to keep each other safe from wind.' },
  { id: 32, zone: 'moon-village', region: 'moon', gender: 'female', name: 'Pebble', voice: 'en-NZ-MollyNeural', rate: '+1%', pitch: '+11Hz',
    text: 'Mooncap Village was built where two gentle streams hug our mossy valley.' },
  { id: 33, zone: 'moon-village', region: 'moon', gender: 'child', name: 'Dot', voice: 'en-US-AnaNeural', rate: '+4%', pitch: '+16Hz',
    text: 'Boop! Saying sorry quickly helps friendships bounce back like soft moss!' },

  // moon-nook (4) — Toadstool Nook
  { id: 34, zone: 'moon-nook', region: 'moon', gender: 'female', name: 'Truffle', voice: 'en-GB-HollieNeural', rate: '+2%', pitch: '+12Hz',
    text: 'Toadstool Nook is the warmest red-capped cottage for quiet reading.' },
  { id: 35, zone: 'moon-nook', region: 'moon', gender: 'child', name: 'Pipkin', voice: 'en-US-AnaNeural', rate: '+3%', pitch: '+15Hz',
    text: 'I baked berry scones with Milo from Mooncap Square, want a nibble?' },
  { id: 36, zone: 'moon-nook', region: 'moon', gender: 'male', name: 'Button', voice: 'en-CA-LiamNeural', rate: '+2%', pitch: '+9Hz',
    text: 'Good day! Crossing our wooden bridge lets you hear the stream giggle.' },
  { id: 37, zone: 'moon-nook', region: 'moon', gender: 'female', name: 'Nori', voice: 'en-SG-LunaNeural', rate: '+3%', pitch: '+13Hz',
    text: 'Small steps across slippery stones are always better than rushing fast.' },

  // mother-mooncap (4) — Mother Mooncap / Spring
  { id: 38, zone: 'mother-mooncap', region: 'moon', gender: 'female', name: 'Luma', voice: 'en-NZ-MollyNeural', rate: '+0%', pitch: '+10Hz',
    text: 'Mother Mooncap is our oldest mushroom friend who watches over the spring.' },
  { id: 39, zone: 'mother-mooncap', region: 'moon', gender: 'child', name: 'Glimmer', voice: 'en-US-AnaNeural', rate: '+2%', pitch: '+15Hz',
    text: 'You can calm or awaken Mother Mooncap spores right under her cap!' },
  { id: 40, zone: 'mother-mooncap', region: 'moon', gender: 'male', name: 'Bloop', voice: 'en-GB-OliverNeural', rate: '+1%', pitch: '+8Hz',
    text: 'Listen carefully! The rainbow waterfall sings a tiny lullaby all day.' },
  { id: 41, zone: 'mother-mooncap', region: 'moon', gender: 'female', name: 'Clover', voice: 'en-GB-HollieNeural', rate: '+1%', pitch: '+12Hz',
    text: 'A gentle word glows softly in the dark, just like these floating spores.' },

  // moon-square (5) — Mooncap Square
  { id: 42, zone: 'moon-square', region: 'moon', gender: 'male', name: 'Milo', voice: 'en-IE-ConnorNeural', rate: '+1%', pitch: '+9Hz',
    text: 'Good day! Welcome to Mooncap Square, our cozy heart by the warm campfire.' },
  { id: 43, zone: 'moon-square', region: 'moon', gender: 'child', name: 'Tilly', voice: 'en-US-AnaNeural', rate: '+3%', pitch: '+16Hz',
    text: 'Whenever someone feels shy, our square saves them a sunny seat!' },
  { id: 44, zone: 'moon-square', region: 'moon', gender: 'female', name: 'Fawn', voice: 'en-SG-LunaNeural', rate: '+2%', pitch: '+12Hz',
    text: 'Our Fruit Market and Little Library keep neighbors visiting each other.' },
  { id: 45, zone: 'moon-square', region: 'moon', gender: 'male', name: 'Poppy', voice: 'en-CA-LiamNeural', rate: '+2%', pitch: '+10Hz',
    text: 'We share warm mushroom tea after every splashy bridge adventure.' },
  { id: 46, zone: 'moon-square', region: 'moon', gender: 'female', name: 'Mimi', voice: 'en-NZ-MollyNeural', rate: '+2%', pitch: '+13Hz',
    text: 'Being different makes our village prettier, like spots on every cap.' },

  // moon-bridges (2) — Creek Bridges
  { id: 47, zone: 'moon-bridges', region: 'moon', gender: 'child', name: 'Skip', voice: 'en-US-AnaNeural', rate: '+3%', pitch: '+15Hz',
    text: 'I count the stepping planks on both bridges so nobody ever gets lost.' },
  { id: 48, zone: 'moon-bridges', region: 'moon', gender: 'male', name: 'Wren', voice: 'en-IE-ConnorNeural', rate: '+1%', pitch: '+10Hz',
    text: 'Good bridges bring two banks together, just like kind listening does.' },

  // ======================== SAGUARO RED ROCK (18 elves) ========================
  // saguaro-village (5) — Saguaro Village
  { id: 49, zone: 'saguaro-village', region: 'desert', gender: 'male', name: 'Flint', voice: 'en-US-AndrewNeural', rate: '-8%', pitch: '-6Hz',
    text: 'Good day, traveler. Saguaro Village stands strong where warm canyon winds rest.' },
  { id: 50, zone: 'saguaro-village', region: 'desert', gender: 'female', name: 'Sol', voice: 'en-US-EmmaNeural', rate: '-7%', pitch: '-4Hz',
    text: 'A cactus saves quiet raindrops inside, teaching us patience through dry days.' },
  { id: 51, zone: 'saguaro-village', region: 'desert', gender: 'child', name: 'Peb', voice: 'en-US-AnaNeural', rate: '-5%', pitch: '+2Hz',
    text: 'Our campfire keeps everyone cozy when the desert air turns cool.' },
  { id: 52, zone: 'saguaro-village', region: 'desert', gender: 'male', name: 'Clay', voice: 'en-US-ChristopherNeural', rate: '-9%', pitch: '-8Hz',
    text: 'Deep roots keep tall saguaros steady when dusty gusts sweep the mesa.' },
  { id: 53, zone: 'saguaro-village', region: 'desert', gender: 'female', name: 'Sienna', voice: 'en-AU-NatashaNeural', rate: '-7%', pitch: '-5Hz',
    text: 'Follow the ridge trail to visit our new Sun Garden and Council Mesa.' },

  // yucca-gardens (3) — Yucca Gardens
  { id: 54, zone: 'yucca-gardens', region: 'desert', gender: 'female', name: 'Agave', voice: 'en-AU-NatashaNeural', rate: '-6%', pitch: '-4Hz',
    text: 'Yucca Gardens bloom bravely even where the red soil feels dry.' },
  { id: 55, zone: 'yucca-gardens', region: 'desert', gender: 'male', name: 'Mesa', voice: 'en-US-BrianNeural', rate: '-8%', pitch: '-6Hz',
    text: 'Courage means standing tall like a yucca when the path looks steep.' },
  { id: 56, zone: 'yucca-gardens', region: 'desert', gender: 'child', name: 'Dusty', voice: 'en-US-AnaNeural', rate: '-4%', pitch: '+3Hz',
    text: 'Look closely at the flower tips! Tiny bright buds hide in the shade.' },

  // sandstone-arch (2) — Sandstone Arch
  { id: 57, zone: 'sandstone-arch', region: 'desert', gender: 'male', name: 'Canyon', voice: 'en-US-RogerNeural', rate: '-10%', pitch: '-8Hz',
    text: 'Wind and patience carved Sandstone Arch slowly, one gentle grain at a time.' },
  { id: 58, zone: 'sandstone-arch', region: 'desert', gender: 'female', name: 'Amber', voice: 'en-US-EmmaNeural', rate: '-7%', pitch: '-4Hz',
    text: 'Passing under this arch reminds us that calm effort shapes great things.' },

  // mesa-sun (4) — Mesa Sun Garden
  { id: 59, zone: 'mesa-sun', region: 'desert', gender: 'female', name: 'Cinder', voice: 'en-US-EmmaNeural', rate: '-7%', pitch: '-4Hz',
    text: 'Mesa Sun Garden was raised high so every canyon neighbor shares its light.' },
  { id: 60, zone: 'mesa-sun', region: 'desert', gender: 'male', name: 'Ochre', voice: 'en-AU-WilliamMultilingualNeural', rate: '-8%', pitch: '-6Hz',
    text: 'Warmth shared with others never grows smaller, just like sunlight on stone.' },
  { id: 61, zone: 'mesa-sun', region: 'desert', gender: 'child', name: 'Sunny', voice: 'en-US-AnaNeural', rate: '-4%', pitch: '+3Hz',
    text: 'Cross the stone ridge bridge with me to peek inside Red Rock Council!' },
  { id: 62, zone: 'mesa-sun', region: 'desert', gender: 'female', name: 'Marigold', voice: 'en-AU-NatashaNeural', rate: '-6%', pitch: '-4Hz',
    text: 'Look down from the ledge. Every trail below tells a quiet canyon story.' },

  // red-rock-council (4) — Red Rock Council
  { id: 63, zone: 'red-rock-council', region: 'desert', gender: 'male', name: 'Dune', voice: 'en-US-ChristopherNeural', rate: '-9%', pitch: '-7Hz',
    text: 'Red Rock Council is where canyon elders gather to make fair choices.' },
  { id: 64, zone: 'red-rock-council', region: 'desert', gender: 'female', name: 'Terra', voice: 'en-AU-NatashaNeural', rate: '-7%', pitch: '-5Hz',
    text: 'A calm mind listens like red rock, steady before speaking a word.' },
  { id: 65, zone: 'red-rock-council', region: 'desert', gender: 'male', name: 'Jasper', voice: 'en-US-AndrewNeural', rate: '-8%', pitch: '-6Hz',
    text: 'We trade news with Canopy Council so distant villages stay close friends.' },
  { id: 66, zone: 'red-rock-council', region: 'desert', gender: 'child', name: 'Sparkle', voice: 'en-US-AnaNeural', rate: '-4%', pitch: '+2Hz',
    text: 'All four council seats are ready whenever you want to rest and think.' },

  // ======================== SKY LAKES (21 elves) ========================
  // sky-hub (5) — Sky Hub
  { id: 67, zone: 'sky-hub', region: 'wetland', gender: 'female', name: 'Ripple', voice: 'en-GB-HollieNeural', rate: '-15%', pitch: '+4Hz',
    text: 'Good day, drift gently. Sky Lakes began when quiet clouds rested on water.' },
  { id: 68, zone: 'sky-hub', region: 'wetland', gender: 'male', name: 'Zephyr', voice: 'en-GB-OliverNeural', rate: '-16%', pitch: '-2Hz',
    text: 'Every island waterfall feeds the peaceful lake far below our feet.' },
  { id: 69, zone: 'sky-hub', region: 'wetland', gender: 'child', name: 'Dewy', voice: 'en-US-AnaNeural', rate: '-14%', pitch: '+6Hz',
    text: 'Watch the lily pads drift. Slow breaths help heavy feelings float away.' },
  { id: 70, zone: 'sky-hub', region: 'wetland', gender: 'female', name: 'Aura', voice: 'en-IE-EmilyNeural', rate: '-16%', pitch: '+5Hz',
    text: 'Our campfire floats softly above the clouds, welcoming weary flyers home.' },
  { id: 71, zone: 'sky-hub', region: 'wetland', gender: 'male', name: 'Cirrus', voice: 'en-IE-ConnorNeural', rate: '-15%', pitch: '-1Hz',
    text: 'From here, golden bridges carry you to Lotus Exchange and Rain Archive.' },

  // lotus-exchange (3) — Lotus Exchange
  { id: 72, zone: 'lotus-exchange', region: 'wetland', gender: 'female', name: 'Mist', voice: 'en-IE-EmilyNeural', rate: '-16%', pitch: '+5Hz',
    text: 'Lotus Exchange gathers sky berries and rare blooms grown in drifting mist.' },
  { id: 73, zone: 'lotus-exchange', region: 'wetland', gender: 'male', name: 'Brook', voice: 'en-GB-OliverNeural', rate: '-15%', pitch: '-2Hz',
    text: 'Water stays clearest when it keeps moving softly and shares its calm.' },
  { id: 74, zone: 'lotus-exchange', region: 'wetland', gender: 'child', name: 'Float', voice: 'en-US-AnaNeural', rate: '-14%', pitch: '+7Hz',
    text: 'Our flower house smells like rainclouds and sweet lotus petals.' },

  // rain-archive (3) — Rain Archive
  { id: 75, zone: 'rain-archive', region: 'wetland', gender: 'male', name: 'Wisp', voice: 'en-GB-OliverNeural', rate: '-17%', pitch: '-3Hz',
    text: 'Rain Archive keeps every song the sky whispers inside quiet glowing books.' },
  { id: 76, zone: 'rain-archive', region: 'wetland', gender: 'female', name: 'Drizzle', voice: 'en-GB-HollieNeural', rate: '-16%', pitch: '+4Hz',
    text: 'Questions are like raindrops. Each curious drop helps your mind bloom.' },
  { id: 77, zone: 'rain-archive', region: 'wetland', gender: 'child', name: 'Pitter', voice: 'en-US-AnaNeural', rate: '-13%', pitch: '+6Hz',
    text: 'Listen to our waterfall spill down while you turn a quiet page.' },

  // mist-cay (2) — Mist Cay
  { id: 78, zone: 'mist-cay', region: 'wetland', gender: 'female', name: 'Vapor', voice: 'en-IE-EmilyNeural', rate: '-16%', pitch: '+5Hz',
    text: 'Mist Cay is where our smallest cloud homes wake to soft silver fog.' },
  { id: 79, zone: 'mist-cay', region: 'wetland', gender: 'male', name: 'Drift', voice: 'en-CA-LiamNeural', rate: '-15%', pitch: '-2Hz',
    text: 'Even on foggy days, the next gentle step always reveals itself.' },

  // azure-cay (2) — Azure Cay
  { id: 80, zone: 'azure-cay', region: 'wetland', gender: 'child', name: 'Sky', voice: 'en-US-AnaNeural', rate: '-14%', pitch: '+7Hz',
    text: 'Azure Cay borrows its calm blue glow from the wide lake below.' },
  { id: 81, zone: 'azure-cay', region: 'wetland', gender: 'female', name: 'Celeste', voice: 'en-GB-HollieNeural', rate: '-17%', pitch: '+4Hz',
    text: 'Pause a moment when you feel hurried. Quiet hearts see farther.' },

  // lily-cay (2) — Lily Cay
  { id: 82, zone: 'lily-cay', region: 'wetland', gender: 'male', name: 'Reed', voice: 'en-GB-OliverNeural', rate: '-16%', pitch: '-2Hz',
    text: 'Lily Cay holds five pearl homes tucked gently beside our falling stream.' },
  { id: 83, zone: 'lily-cay', region: 'wetland', gender: 'female', name: 'Nymph', voice: 'en-IE-EmilyNeural', rate: '-16%', pitch: '+5Hz',
    text: 'A lily rests lightly on deep water, trusting it will stay afloat.' },

  // sky-med-0..3 (4) — 4 Meditation Islands
  { id: 84, zone: 'sky-med-0', region: 'wetland', gender: 'female', name: 'Lotus', voice: 'en-GB-HollieNeural', rate: '-18%', pitch: '+3Hz',
    text: 'Still Lotus Pavilion waits with three soft cushions for peaceful breathing.' },
  { id: 85, zone: 'sky-med-1', region: 'wetland', gender: 'male', name: 'Still', voice: 'en-GB-OliverNeural', rate: '-18%', pitch: '-3Hz',
    text: 'Rest inside Mist Breath Pavilion. Let your worries float out like clouds.' },
  { id: 86, zone: 'sky-med-2', region: 'wetland', gender: 'child', name: 'Breeze', voice: 'en-US-AnaNeural', rate: '-15%', pitch: '+5Hz',
    text: 'Pick a flower cushion in Cloud Calm Pavilion and listen to the wind.' },
  { id: 87, zone: 'sky-med-3', region: 'wetland', gender: 'female', name: 'Serene', voice: 'en-IE-EmilyNeural', rate: '-17%', pitch: '+4Hz',
    text: 'Ripple Rest Pavilion reminds us that calm hearts make calm ripples around.' },

  // ======================== FLOWER FAIRY VALLEY (18 elves) ========================
  // valley-plaza (4) — Valley Plaza
  { id: 88, zone: 'valley-plaza', region: 'valley', gender: 'female', name: 'Petal', voice: 'en-US-JennyNeural', rate: '+9%', pitch: '+6Hz',
    text: 'Good day! Welcome to Flower Fairy Valley, where every color loves to dance!' },
  { id: 89, zone: 'valley-plaza', region: 'valley', gender: 'male', name: 'Zinnia', voice: 'en-US-GuyNeural', rate: '+8%', pitch: '+4Hz',
    text: 'Hop on the crystal flower cart to ride past all six blooming gardens!' },
  { id: 90, zone: 'valley-plaza', region: 'valley', gender: 'child', name: 'Pippa', voice: 'en-US-AnaNeural', rate: '+10%', pitch: '+10Hz',
    text: 'Trying something new is fun, just like a butterfly tasting a fresh bloom!' },
  { id: 91, zone: 'valley-plaza', region: 'valley', gender: 'female', name: 'Flora', voice: 'en-US-AriaNeural', rate: '+9%', pitch: '+7Hz',
    text: 'Look up at both hills! You can visit our assembly and music halls!' },

  // valley-garden-0..5 (6) — Six flower cart gardens
  { id: 92, zone: 'valley-garden-0', region: 'valley', gender: 'child', name: 'Daisy', voice: 'en-US-AnaNeural', rate: '+10%', pitch: '+10Hz',
    text: 'Sunny blooms wave hello at the market gate. Wave right back!' },
  { id: 93, zone: 'valley-garden-1', region: 'valley', gender: 'female', name: 'Peach', voice: 'en-US-AvaNeural', rate: '+9%', pitch: '+7Hz',
    text: 'Our peach orchard smells so sweet when the crystal cart breezes by!' },
  { id: 94, zone: 'valley-garden-2', region: 'valley', gender: 'male', name: 'Sakura', voice: 'en-NZ-MitchellNeural', rate: '+8%', pitch: '+4Hz',
    text: 'Every drifting pink petal shows how joyful it feels to let go.' },
  { id: 95, zone: 'valley-garden-3', region: 'valley', gender: 'female', name: 'Peony', voice: 'en-US-JennyNeural', rate: '+10%', pitch: '+8Hz',
    text: 'Big fluffy petals grow brighter when they share sunshine with each other!' },
  { id: 96, zone: 'valley-garden-4', region: 'valley', gender: 'male', name: 'Crimson', voice: 'en-CA-LiamNeural', rate: '+8%', pitch: '+5Hz',
    text: 'Roses have tiny thorns, so handle gentle hearts with extra care.' },
  { id: 97, zone: 'valley-garden-5', region: 'valley', gender: 'child', name: 'Iris', voice: 'en-US-AnaNeural', rate: '+9%', pitch: '+11Hz',
    text: 'Six gardens make one rainbow ring! Together we shine twice as bright!' },

  // valley-assembly (4) — Blossom Assembly Terrace
  { id: 98, zone: 'valley-assembly', region: 'valley', gender: 'female', name: 'Clover', voice: 'en-US-AriaNeural', rate: '+8%', pitch: '+6Hz',
    text: 'Blossom Assembly Hall gathers every gardener to plan our next blooming festival!' },
  { id: 99, zone: 'valley-assembly', region: 'valley', gender: 'male', name: 'Thymus', voice: 'en-US-EricNeural', rate: '+8%', pitch: '+4Hz',
    text: 'Petal Archive keeps bright sketches of every rare bloom in our valley.' },
  { id: 100, zone: 'valley-assembly', region: 'valley', gender: 'child', name: 'Nectar', voice: 'en-US-AnaNeural', rate: '+10%', pitch: '+11Hz',
    text: 'Nectar Nook shares honey drops with bees, beetles, and smiling visitors!' },
  { id: 101, zone: 'valley-assembly', region: 'valley', gender: 'female', name: 'Marjoram', voice: 'en-US-JennyNeural', rate: '+9%', pitch: '+7Hz',
    text: 'Working as a team turns bare soil into a hill full of color!' },

  // valley-performance (4) — Starbloom Performance Terrace
  { id: 102, zone: 'valley-performance', region: 'valley', gender: 'female', name: 'Lyra', voice: 'en-US-AvaNeural', rate: '+9%', pitch: '+8Hz',
    text: 'Welcome to Starbloom Performance Hall! Take a cozy seat facing our stage!' },
  { id: 103, zone: 'valley-performance', region: 'valley', gender: 'male', name: 'Chime', voice: 'en-US-GuyNeural', rate: '+8%', pitch: '+5Hz',
    text: 'Practice a tiny song every day, and soon your melody fills the valley!' },
  { id: 104, zone: 'valley-performance', region: 'valley', gender: 'child', name: 'Tinkle', voice: 'en-US-AnaNeural', rate: '+11%', pitch: '+11Hz',
    text: 'Lantern Studio paints sparkling lights for our big hilltop music shows!' },
  { id: 105, zone: 'valley-performance', region: 'valley', gender: 'female', name: 'Melody', voice: 'en-US-AriaNeural', rate: '+10%', pitch: '+8Hz',
    text: 'Chime Pavilion rings softly whenever happy laughter drifts up the hill!' }
];

export const elfDialogue = entries.map(entry => ({
  ...entry,
  file: new URL(`../asset/voices/elf-${String(entry.id).padStart(3, '0')}.mp3`, import.meta.url).href
}));

const byZone = new Map();
const byRegion = new Map();
for (const entry of elfDialogue) {
  if (!byZone.has(entry.zone)) byZone.set(entry.zone, []);
  byZone.get(entry.zone).push(entry);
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

export function elfProfile(x, z, index = 0, zone = null) {
  const pool = (zone && byZone.get(zone)) || byRegion.get(elfRegion(x, z)) || byRegion.get('forest');
  const pick = zone ? pool[index % pool.length] : pool[Math.abs(Math.round(x * 7 + z * 13) + index) % pool.length];
  const { id, region, gender, name, text, file } = pick;
  return { id, zone: pick.zone, region, gender, name, text, file };
}
