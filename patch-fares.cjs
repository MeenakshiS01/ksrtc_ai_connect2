const fs = require('fs');

const fleetPath = 'c:/Users/My Pc/.gemini/antigravity/scratch/ksrtc-ai-connect/src/data/fleet.js';
let content = fs.readFileSync(fleetPath, 'utf8');

const minFares = {
    'ordinary': 10,
    'fast_passenger': 15,
    'super_fast': 22,
    'super_express': 28,
    'super_deluxe': 40,
    'ac_luxury': 60,
    'low_floor_ac': 26,
    'swift_deluxe': 40,
    'swift_super_fast': 22,
    'swift_ac_premium': 60,
    'garuda_ac_seater': 60,
    'swift_garuda_ac': 60,
    'gajaraj_sleeper': 130,
    'swift_hybrid_ac': 100,
    'swift_hybrid_non_ac': 60,
    'minnal_ac': 60,
    'sabari_intercity': 40,
    'volvo_seater': 80,
    'volvo_sleeper': 130,
    'ac_multi_axle': 100,
    've_sleeper': 130,
    'luxury_25': 150
};

// First, remove existing minFare to avoid duplicates
content = content.replace(/\s*minFare:\s*\d+,/g, '');

for (const [id, mfare] of Object.entries(minFares)) {
    const regex = new RegExp(`(id:\\s*"${id}",[\\s\\S]*?ratePerKm:\\s*[\\d\\.]+),?`, 'g');
    content = content.replace(regex, `$1,\n    minFare: ${mfare},`);
}

fs.writeFileSync(fleetPath, content, 'utf8');
console.log("Successfully patched fleet.js with correct min fares");
