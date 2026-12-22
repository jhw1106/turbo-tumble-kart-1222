// Turbo Tumble Kart — content catalogue: 8 tracks, 12 racers, 8 bodies x 6 tires
// x 6 engines x 4 gliders = 1,152 kart builds, 12 items, 4 modes, 3 difficulties,
// 3 cups, 24 achievements. Every number in the title is a real, playable axis.
export const TRACKS = [
  { id:'coast', name:'Sunspill Coast', cup:'Sunrise Cup', laps:3, len:210, theme:'coast',
    blurb:'Boardwalk straights, lighthouse hairpins and gull-dodging seaside sweepers.',
    sky:['#2e9be6','#bfeaff'], sun:'#fff3b0', far:'#3d7ea6', ground:'#f2d492', ground2:'#eac87e',
    road:'#5b6670', road2:'#525c64', rumble:['#ff5964','#ffffff'], lane:'#ffffff', prop:'palm', prop2:'umbrella' },
  { id:'dunes', name:'Saffron Dunes', cup:'Sunrise Cup', laps:3, len:230, theme:'desert',
    blurb:'Canyon chicanes between red mesas, cactus slaloms and a mirage straight.',
    sky:['#f7a541','#ffe3b3'], sun:'#fff7d6', far:'#c96f4a', ground:'#eec27f', ground2:'#e3b26a',
    road:'#8a6f55', road2:'#7d6450', rumble:['#d1495b','#ffe8d6'], lane:'#fff3d6', prop:'cactus', prop2:'mesa' },
  { id:'pine', name:'Pinewood Hollow', cup:'Sunrise Cup', laps:3, len:220, theme:'forest',
    blurb:'A mossy forest loop: log bridges, mushroom rings and firefly tunnels.',
    sky:['#7fc8a9','#e6ffd9'], sun:'#fffbe0', far:'#2f6b4f', ground:'#5da85f', ground2:'#529653',
    road:'#6b5d4f', road2:'#605244', rumble:['#ffb703','#ffffff'], lane:'#ffffff', prop:'pine', prop2:'mushroom' },
  { id:'candy', name:'Sugarplum Circuit', cup:'Sunrise Cup', laps:3, len:200, theme:'candy',
    blurb:'Lollipop forests, a jellybean chicane and frosting-covered esses.',
    sky:['#ff9ecb','#ffe6f4'], sun:'#ffffff', far:'#e56aa0', ground:'#ffd6ec', ground2:'#ffc4e0',
    road:'#8e5ea2', road2:'#7f5294', rumble:['#ff477e','#ffffff'], lane:'#ffe5f1', prop:'lollipop', prop2:'cupcake' },
  { id:'neon', name:'Neon Harbor Nights', cup:'Starlight Cup', laps:3, len:240, theme:'neon',
    blurb:'Rain-slick downtown avenues under hologram billboards and harbor cranes.',
    sky:['#141433','#3b2d6e'], sun:'#e8e6ff', far:'#1d1d42', ground:'#23233f', ground2:'#1e1e36',
    road:'#33334d', road2:'#2c2c44', rumble:['#00e5ff','#ff2e88'], lane:'#b8f6ff', prop:'sign', prop2:'lamp' },
  { id:'frost', name:'Aurora Frostpeak', cup:'Starlight Cup', laps:3, len:235, theme:'snow',
    blurb:'Aurora-lit alpine switchbacks, ice patches and a frozen-lake straight.',
    sky:['#1b3a5c','#7fd4c1'], sun:'#eafff5', far:'#dceef5', ground:'#eef7fb', ground2:'#ddeef7',
    road:'#7d93a8', road2:'#71879c', rumble:['#e63946','#ffffff'], lane:'#ffffff', prop:'snowpine', prop2:'snowman' },
  { id:'magma', name:'Magma Falls', cup:'Starlight Cup', laps:3, len:225, theme:'volcano',
    blurb:'Basalt causeways over lava rivers, ember drifts and a caldera climb.',
    sky:['#3a1c2e','#8c3b2e'], sun:'#ffb703', far:'#2b1a22', ground:'#4a3436', ground2:'#41302f',
    road:'#3d3d45', road2:'#35353d', rumble:['#ff8500','#2b2b2b'], lane:'#ffd60a', prop:'obsidian', prop2:'ember' },
  { id:'orbit', name:'Orbital Ring Station', cup:'Starlight Cup', laps:3, len:250, theme:'space',
    blurb:'A rotating station ring: docking arms, solar wings and Earth below.',
    sky:['#050510','#1c2a5e'], sun:'#ffffff', far:'#101736', ground:'#2a3350', ground2:'#252d47',
    road:'#454f73', road2:'#3e4768', rumble:['#ffd60a','#4361ee'], lane:'#caf0f8', prop:'antenna', prop2:'crate' },
];
export const CUPS = [
  { id:'sunrise', name:'Sunrise Cup', tracks:['coast','dunes','pine','candy'], icon:'☀' },
  { id:'starlight', name:'Starlight Cup', tracks:['neon','frost','magma','orbit'], icon:'★' },
  { id:'allcup', name:'Grand Tour Cup', tracks:['coast','dunes','pine','candy','neon','frost','magma','orbit'], icon:'♛' },
];
// stats 1..10: speed, accel, handling, weight
export const RACERS = [
  { id:'pip', name:'Pip', species:'Fox', color:'#ff8c42', suit:'#2ec4b6', speed:6, accel:8, handling:8, weight:4, quote:'Small kart, big grin!' },
  { id:'bruna', name:'Bruna', species:'Bear', color:'#8a5a44', suit:'#e63946', speed:8, accel:5, handling:5, weight:10, quote:'Out of my way, cub.' },
  { id:'miko', name:'Miko', species:'Cat', color:'#f4f1de', suit:'#ff2e88', speed:6, accel:9, handling:9, weight:3, quote:'Nine lives, zero brakes.' },
  { id:'dario', name:'Dario', species:'Lizard', color:'#57cc99', suit:'#22577a', speed:7, accel:7, handling:7, weight:6, quote:'Smooth is fast.' },
  { id:'otto', name:'Otto', species:'Owl', color:'#9d8189', suit:'#ffd60a', speed:5, accel:7, handling:10, weight:4, quote:'I saw that shortcut.' },
  { id:'zara', name:'Zara', species:'Zebra', color:'#e8e8e8', suit:'#4361ee', speed:9, accel:6, handling:6, weight:7, quote:'Stripes mean speed.' },
  { id:'kenji', name:'Kenji', species:'Tanuki', color:'#c08552', suit:'#386641', speed:7, accel:8, handling:6, weight:6, quote:'Luck rides shotgun.' },
  { id:'luna', name:'Luna', species:'Rabbit', color:'#cdb4db', suit:'#5a189a', speed:8, accel:9, handling:5, weight:3, quote:'Catch me if you can!' },
  { id:'gordo', name:'Gordo', species:'Hippo', color:'#a2d2ff', suit:'#fb8500', speed:9, accel:4, handling:4, weight:10, quote:'Momentum is my friend.' },
  { id:'ivy', name:'Ivy', species:'Frog', color:'#80ed99', suit:'#007f5f', speed:5, accel:10, handling:8, weight:2, quote:'Hop, skip, podium!' },
  { id:'rex', name:'Rex', species:'Dino', color:'#90a955', suit:'#bc4749', speed:10, accel:5, handling:4, weight:9, quote:'Extinct? Never heard of it.' },
  { id:'nova', name:'Nova', species:'Robot', color:'#adb5bd', suit:'#00b4d8', speed:7, accel:7, handling:8, weight:8, quote:'OPTIMAL LINE COMPUTED.' },
];
export const BODIES = [
  { id:'standard', name:'Standard Kart', speed:0, accel:0, handling:0, weight:0, color:null, blurb:'Balanced all-rounder.' },
  { id:'bolt', name:'Bolt Buggy', speed:1, accel:1, handling:-1, weight:-1, color:'#ffd60a', blurb:'Light and lively.' },
  { id:'rhino', name:'Rhino Hauler', speed:1, accel:-2, handling:-2, weight:3, color:'#6c757d', blurb:'Shoves rivals aside.' },
  { id:'feather', name:'Feather Frame', speed:-1, accel:2, handling:2, weight:-2, color:'#caf0f8', blurb:'Featherweight dancer.' },
  { id:'comet', name:'Comet GT', speed:2, accel:0, handling:-1, weight:0, color:'#e63946', blurb:'Top-end rocket.' },
  { id:'turtle', name:'Tortoise Tourer', speed:-2, accel:1, handling:3, weight:1, color:'#2a9d8f', blurb:'Never misses an apex.' },
  { id:'phantom', name:'Phantom X', speed:2, accel:1, handling:-2, weight:-1, color:'#3a0ca3', blurb:'Glass cannon.' },
  { id:'bumble', name:'Bumble Bee', speed:0, accel:2, handling:1, weight:-1, color:'#ffb703', blurb:'Buzzes off the line.' },
];
export const TIRES = [
  { id:'slick', name:'Slick Tires', speed:1, accel:0, handling:-1, grip:0.9, blurb:'Fast on dry tarmac.' },
  { id:'grip', name:'Grip Tires', speed:0, accel:0, handling:2, grip:1.15, blurb:'Corners on rails.' },
  { id:'sponge', name:'Sponge Tires', speed:-1, accel:1, handling:1, grip:1.05, offroad:0.5, blurb:'Shrugs off rough ground.' },
  { id:'monster', name:'Monster Tires', speed:0, accel:-1, handling:-1, grip:0.95, offroad:0.25, weight:1, blurb:'Eats dirt for breakfast.' },
  { id:'ice', name:'Frost Tires', speed:1, accel:1, handling:-2, grip:0.8, blurb:'Drift machine.' },
  { id:'leaf', name:'Leaf Tires', speed:0, accel:2, handling:0, grip:1.0, blurb:'Quick off every corner.' },
];
export const ENGINES = [
  { id:'putt', name:'Putt-Putt 50cc', speed:-1, accel:2, blurb:'Gentle but eager.' },
  { id:'tour', name:'Touring 100cc', speed:0, accel:0, blurb:'The paddock standard.' },
  { id:'sport', name:'Sport 150cc', speed:1, accel:0, blurb:'A healthy step up.' },
  { id:'turbo', name:'Turbo 200cc', speed:2, accel:-1, blurb:'Boost-hungry beast.' },
  { id:'rocket', name:'Rocket 300cc', speed:3, accel:-2, blurb:'Hold on tight.' },
  { id:'electric', name:'Volt Electric', speed:0, accel:3, blurb:'Instant torque.' },
];
export const GLIDERS = [
  { id:'none', name:'No Glider', air:0, blurb:'Stay grounded.' },
  { id:'paper', name:'Paper Plane', air:1, blurb:'Floats over ramps.' },
  { id:'wing', name:'Sunset Wing', air:2, blurb:'Long, fast glides.' },
  { id:'jet', name:'Jet Sail', air:3, blurb:'Ramp jumps become flights.' },
];
export const ITEMS = [
  { id:'mushroom', name:'Turbo Cap', icon:'🍄', blurb:'Instant speed boost.' },
  { id:'triple', name:'Triple Turbo Caps', icon:'🍄🍄🍄', blurb:'Three boosts in a row.' },
  { id:'banana', name:'Slippery Peel', icon:'🍌', blurb:'Drop it: rivals spin out.' },
  { id:'orb', name:'Seeker Orb', icon:'🔮', blurb:'Homes in on the kart ahead.' },
  { id:'star', name:'Comet Star', icon:'⭐', blurb:'Invincible, faster, sparkly.' },
  { id:'bolt', name:'Storm Bolt', icon:'⚡', blurb:'Shrinks every rival ahead.' },
  { id:'bomb', name:'Boom Barrel', icon:'💣', blurb:'Lob it: big blast radius.' },
  { id:'magnet', name:'Coin Magnet', icon:'🧲', blurb:'Pulls coins, tugs rivals.' },
  { id:'shield', name:'Bubble Shield', icon:'🫧', blurb:'Blocks one hit.' },
  { id:'oil', name:'Ink Slick', icon:'🖤', blurb:'A spin-out puddle behind you.' },
  { id:'rocket', name:'Rocket Ride', icon:'🚀', blurb:'Autopilot blast up the field.' },
  { id:'fakebox', name:'Decoy Box', icon:'🎁', blurb:'Looks like an item box. Isn’t.' },
];
export const MODES = [
  { id:'gp', name:'Grand Prix', icon:'🏆', blurb:'A cup of races, points for every finish. Champion takes the trophy.' },
  { id:'tt', name:'Time Trial', icon:'⏱', blurb:'You, the clock and your ghost. Best laps saved per track.' },
  { id:'ko', name:'Knockout', icon:'💥', blurb:'Every 25 seconds the last kart is eliminated. Survive!' },
  { id:'battle', name:'Balloon Battle', icon:'🎈', blurb:'Three balloons each. Item hits pop them. Last kart rolling wins.' },
];
export const DIFFS = [
  { id:'rookie', name:'Rookie', ai:0.82, itemRate:0.5, blurb:'Friendly rivals, gentle items.' },
  { id:'pro', name:'Pro', ai:0.94, itemRate:1.0, blurb:'A proper scrap for the podium.' },
  { id:'master', name:'Master', ai:1.03, itemRate:1.5, blurb:'Ruthless. Bring your A-game.' },
];
export const ACHIEVEMENTS = [
  ['first_win','First Trophy','Win any race.'],['podium','Podium Regular','Finish top 3 five times.'],
  ['cup_champ','Cup Champion','Win a Grand Prix cup.'],['grand_tour','Grand Tourist','Win the 8-race Grand Tour Cup.'],
  ['drift_king','Drift Royalty','Release 25 drift boosts.'],['item_ace','Item Ace','Land 20 item hits.'],
  ['coin_hog','Coin Hog','Collect 100 coins.'],['comeback','Comeback Kid','Win after being 10th or worse.'],
  ['photo','Photo Finish','Win by under half a second.'],['untouchable','Untouchable','Win without spinning out.'],
  ['ko_survivor','Last Kart Rolling','Win a Knockout.'],['balloon_baron','Balloon Baron','Pop 15 balloons in Battle.'],
  ['tt_ghost','Ghost Buster','Beat your own ghost in Time Trial.'],['all_tracks','World Tour','Race on all 8 tracks.'],
  ['all_racers','Full Roster','Race as 6 different racers.'],['builder','Master Builder','Race with 10 different kart builds.'],
  ['star_power','Star Power','Knock 5 rivals aside while starred.'],['bolt_rod','Storm Caller','Use 10 Storm Bolts.'],
  ['rocket_rider','Rocket Rider','Ride 10 Rocket Rides.'],['perfect_lap','Perfect Lap','Set a lap under 45 seconds.'],
  ['master_win','Master Class','Win on Master difficulty.'],['century','Century Club','Finish 25 races.'],
  ['collector','Trophy Cabinet','Earn 12 other achievements.'],['legend','Turbo Legend','Earn 20 other achievements.'],
].map(([id,name,desc])=>({id,name,desc}));
export const POINTS = [15,12,10,9,8,7,6,5,4,3,2,1];
export const BUILD_COUNT = BODIES.length * TIRES.length * ENGINES.length * GLIDERS.length; // 1152
export const SETUP_COUNT = TRACKS.length * RACERS.length * BUILD_COUNT * MODES.length * DIFFS.length; // 1,327,104
