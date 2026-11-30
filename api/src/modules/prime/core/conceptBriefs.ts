export interface ConceptBrief {
  description: string
  visualBrief: string
  keywords: string[]
  synonyms: string[]
}

const BRIEFS: Record<string, ConceptBrief> = {
  "Rib Expansion": {
    "description": "The concept is the ribs opening evenly so each breath has room.",
    "visualBrief": "A hexagonal ring of paired arcs widening from a quiet center. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "ribs",
      "expansion",
      "breath room",
      "chest"
    ],
    "synonyms": [
      "rib cage",
      "open ribs"
    ]
  },
  "Exhale Length": {
    "description": "Pictures a long unforced exhale that finishes without collapse as a settled state.",
    "visualBrief": "A single tapering curve descending through open space. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "exhale",
      "breath length",
      "release",
      "slow breath"
    ],
    "synonyms": [
      "long exhale",
      "outbreath"
    ]
  },
  "Breath Rhythm": {
    "description": "The premise established here is breath arriving and leaving in an even cadence.",
    "visualBrief": "Alternating short and long arcs around one shared axis. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "breath rhythm",
      "cadence",
      "inhale",
      "exhale"
    ],
    "synonyms": [
      "breathing pace",
      "respiratory rhythm"
    ]
  },
  "Lung Comfort": {
    "description": "The premise established here is lungs that feel spacious rather than tight.",
    "visualBrief": "Two mirrored lobes drawn as open leaf-like geometry. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "lungs",
      "comfort",
      "spaciousness",
      "breath"
    ],
    "synonyms": [
      "lung ease",
      "open lungs"
    ]
  },
  "Airway Openness": {
    "description": "Pictures an airway that stays clear from throat to chest as a settled state.",
    "visualBrief": "A vertical channel with smooth walls and an unblocked core. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "airway",
      "openness",
      "throat",
      "breath"
    ],
    "synonyms": [
      "open airway",
      "clear passage"
    ]
  },
  "Quiet Inhale": {
    "description": "This sigil means an inhale that begins softly and does not startle the body.",
    "visualBrief": "A fine upward crescent that barely disturbs the surrounding space. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "inhale",
      "quiet breath",
      "soft start",
      "nose"
    ],
    "synonyms": [
      "gentle inhale",
      "silent breath"
    ]
  },
  "Breath Recovery": {
    "description": "This sigil means breath returning to ease after effort.",
    "visualBrief": "A broken ring closing back into a complete circle. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "breath recovery",
      "recovery",
      "after effort",
      "calm breath"
    ],
    "synonyms": [
      "second wind",
      "breath return"
    ]
  },
  "Chest Softness": {
    "description": "Pictures a chest that rests open instead of braced as a settled state.",
    "visualBrief": "A wide shallow arch with softened corners. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "chest",
      "softness",
      "unbraced",
      "breath"
    ],
    "synonyms": [
      "soft chest",
      "relaxed thorax"
    ]
  },
  "Warm Feet": {
    "description": "The premise established here is warmth that reaches both feet and stays there.",
    "visualBrief": "Two grounded fans of short rays meeting a horizontal base. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "warm feet",
      "feet",
      "warmth",
      "circulation"
    ],
    "synonyms": [
      "foot warmth",
      "warm soles"
    ]
  },
  "Steady Pulse": {
    "description": "It stands for a pulse that keeps a calm regular beat.",
    "visualBrief": "A horizontal row of equal dots joined by one fine line. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "pulse",
      "heartbeat",
      "steady",
      "rhythm"
    ],
    "synonyms": [
      "regular pulse",
      "calm beat"
    ]
  },
  "Capillary Flow": {
    "description": "Holds the assumption of fine circulation moving freely through small vessels.",
    "visualBrief": "A mesh of hairline paths with no dead ends. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "capillaries",
      "microcirculation",
      "flow",
      "vessels"
    ],
    "synonyms": [
      "small vessels",
      "capillary ease"
    ]
  },
  "Limb Warmth": {
    "description": "Pictures warmth distributed through arms and legs rather than pooled as a settled state.",
    "visualBrief": "Four balanced branches leaving a warm center. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "limbs",
      "warmth",
      "arms",
      "legs"
    ],
    "synonyms": [
      "limb circulation",
      "warm arms"
    ]
  },
  "Vascular Ease": {
    "description": "This sigil means vessels that carry flow without a sense of strain.",
    "visualBrief": "Smooth parallel tubes bending in one relaxed S-curve. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "vessels",
      "vascular",
      "ease",
      "blood flow"
    ],
    "synonyms": [
      "easy vessels",
      "open circulation"
    ]
  },
  "Circulatory Rhythm": {
    "description": "Symbolizes the assumption of circulation moving in a repeatable loop.",
    "visualBrief": "A closed loop of evenly spaced luminous segments. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "circulation",
      "rhythm",
      "loop",
      "flow"
    ],
    "synonyms": [
      "circulatory cycle",
      "blood rhythm"
    ]
  },
  "Blood Warmth": {
    "description": "What is assumed is a felt warmth in the blood rather than at the skin only.",
    "visualBrief": "A core disc sending a soft radial wash outward. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "blood",
      "warmth",
      "core",
      "vitality"
    ],
    "synonyms": [
      "warm blood",
      "inner warmth"
    ]
  },
  "Peripheral Flow": {
    "description": "Symbolizes the assumption of flow that actually arrives at the fingers and toes.",
    "visualBrief": "Rays that reach the edge of the canvas and stop cleanly. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "peripheral",
      "fingers",
      "toes",
      "flow"
    ],
    "synonyms": [
      "extremities",
      "distal flow"
    ]
  },
  "Pulse Calm": {
    "description": "Symbolizes the assumption of a heartbeat that has settled and is no longer racing.",
    "visualBrief": "Widely spaced beats on a single calm baseline. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "pulse calm",
      "heartbeat",
      "settled",
      "slow"
    ],
    "synonyms": [
      "calm pulse",
      "quiet heart rate"
    ]
  },
  "Core Support": {
    "description": "This sigil means a trunk that can hold the body without gripping.",
    "visualBrief": "A strong vertical pillar inside a lighter outer ring. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "core",
      "support",
      "trunk",
      "stability"
    ],
    "synonyms": [
      "core strength",
      "supported torso"
    ]
  },
  "Limb Strength": {
    "description": "The premise established here is arms and legs that feel capable.",
    "visualBrief": "Four firm spokes of equal weight. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "limb strength",
      "arms",
      "legs",
      "capability"
    ],
    "synonyms": [
      "strong limbs",
      "usable strength"
    ]
  },
  "Grip Ease": {
    "description": "Holds the assumption of a hand that can hold without cramping.",
    "visualBrief": "A crescent closing around a small open circle. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "grip",
      "hand",
      "ease",
      "hold"
    ],
    "synonyms": [
      "easy grip",
      "relaxed grasp"
    ]
  },
  "Standing Power": {
    "description": "The premise established here is strength available while standing, not only while straining.",
    "visualBrief": "A vertical form rooted on a wide stable base. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "standing",
      "power",
      "posture",
      "strength"
    ],
    "synonyms": [
      "stand strong",
      "upright power"
    ]
  },
  "Lift Readiness": {
    "description": "What is assumed is the body prepared to lift without bracing in advance.",
    "visualBrief": "A compact coil beneath a rising chevron. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "lift",
      "readiness",
      "strength",
      "preparation"
    ],
    "synonyms": [
      "ready to lift",
      "lifting ease"
    ]
  },
  "Muscle Tone": {
    "description": "Symbolizes the assumption of muscles that are lively rather than slack or clenched.",
    "visualBrief": "Parallel bands with consistent spacing and tension. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "muscle tone",
      "muscles",
      "lively",
      "balance"
    ],
    "synonyms": [
      "toned muscle",
      "even tone"
    ]
  },
  "Functional Strength": {
    "description": "It stands for strength that serves an ordinary movement.",
    "visualBrief": "A lever and fulcrum reduced to two clean shapes. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "functional strength",
      "movement",
      "useful power"
    ],
    "synonyms": [
      "practical strength",
      "usable force"
    ]
  },
  "Stable Exertion": {
    "description": "Holds the assumption of effort that stays organized instead of scattering.",
    "visualBrief": "A triangle that remains level while a smaller form presses upward. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "exertion",
      "stability",
      "effort",
      "control"
    ],
    "synonyms": [
      "steady effort",
      "organized work"
    ]
  },
  "Endurance Base": {
    "description": "Holds the assumption of a reserve that outlasts the first push.",
    "visualBrief": "A low wide plinth under a slender rising line. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "endurance",
      "stamina",
      "base",
      "reserve"
    ],
    "synonyms": [
      "staying power",
      "endurance"
    ]
  },
  "Power Reserve": {
    "description": "What is assumed is strength kept in reserve rather than spent at once.",
    "visualBrief": "A closed vessel shape with a single unused spark inside. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "reserve",
      "power",
      "conservation",
      "strength"
    ],
    "synonyms": [
      "stored power",
      "spare strength"
    ]
  },
  "Tissue Recovery": {
    "description": "This sigil means tissues knitting back toward comfort after use.",
    "visualBrief": "A split line rejoining into one continuous stroke. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "tissue",
      "recovery",
      "repair",
      "comfort"
    ],
    "synonyms": [
      "tissue repair",
      "healing rest"
    ]
  },
  "Rest Between Efforts": {
    "description": "The premise established here is a real pause between bouts of effort.",
    "visualBrief": "Two marks separated by a wide empty interval. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "rest",
      "pause",
      "effort",
      "interval"
    ],
    "synonyms": [
      "rest break",
      "between sets"
    ]
  },
  "Overnight Repair": {
    "description": "The premise established here is repair that belongs to the night.",
    "visualBrief": "A low arc like a horizon with a small mending knot at its center. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "overnight",
      "repair",
      "night",
      "rest"
    ],
    "synonyms": [
      "night repair",
      "sleep recovery"
    ]
  },
  "Muscle Ease": {
    "description": "Symbolizes the assumption of muscles that have let go of leftover holding.",
    "visualBrief": "Loosened parallel waves instead of tight cords. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "muscle ease",
      "release",
      "relaxation",
      "muscles"
    ],
    "synonyms": [
      "loose muscles",
      "unclenched"
    ]
  },
  "Recovery Window": {
    "description": "Symbolizes the assumption of a distinct period in which recovery is allowed.",
    "visualBrief": "A rectangular interval of time drawn only as two verticals and open space. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "recovery window",
      "time",
      "rest",
      "pause"
    ],
    "synonyms": [
      "recovery time",
      "rest period"
    ]
  },
  "Gentle Rebound": {
    "description": "This sigil means energy returning without a jolt.",
    "visualBrief": "A small ball lifted by a soft curve, not a spike. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "rebound",
      "recovery",
      "gentle",
      "return"
    ],
    "synonyms": [
      "bounce back",
      "soft return"
    ]
  },
  "Strain Release": {
    "description": "The premise established here is strain leaving the place it was held.",
    "visualBrief": "A knot drawn open into a smooth line. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "strain",
      "release",
      "letting go",
      "tension"
    ],
    "synonyms": [
      "release strain",
      "unknot"
    ]
  },
  "Post-Effort Calm": {
    "description": "The premise established here is calm that follows work rather than arriving instead of it.",
    "visualBrief": "A settled horizontal after a short rising mark. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "after effort",
      "calm",
      "recovery",
      "rest"
    ],
    "synonyms": [
      "post-workout calm",
      "effort then rest"
    ]
  },
  "Upright Carriage": {
    "description": "The premise established here is the body stacked and easy, not military-stiff.",
    "visualBrief": "A vertical stack of three balanced ovals. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "posture",
      "upright",
      "carriage",
      "alignment"
    ],
    "synonyms": [
      "upright posture",
      "easy stance"
    ]
  },
  "Shoulder Ease": {
    "description": "Symbolizes the assumption of shoulders that rest down and apart.",
    "visualBrief": "Two sloping lines that fall away from the neck. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "shoulders",
      "ease",
      "posture",
      "release"
    ],
    "synonyms": [
      "relaxed shoulders",
      "shoulder rest"
    ]
  },
  "Neck Length": {
    "description": "This sigil means a neck that feels long rather than compressed.",
    "visualBrief": "A slim vertical stem between two wider forms. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "neck",
      "length",
      "posture",
      "ease"
    ],
    "synonyms": [
      "long neck",
      "neck ease"
    ]
  },
  "Spinal Ease": {
    "description": "The premise established here is a spine that stacks without a sense of compression.",
    "visualBrief": "A gentle S reduced to three aligned beads. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "spine",
      "ease",
      "stack",
      "posture"
    ],
    "synonyms": [
      "spinal comfort",
      "easy back"
    ]
  },
  "Pelvic Balance": {
    "description": "This sigil means the pelvis level from side to side.",
    "visualBrief": "A shallow bowl that sits level on a center line. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "pelvis",
      "balance",
      "level",
      "posture"
    ],
    "synonyms": [
      "level pelvis",
      "pelvic ease"
    ]
  },
  "Open Chest": {
    "description": "The concept is a chest that can widen without thrusting.",
    "visualBrief": "An open V whose arms stay soft. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "chest",
      "open",
      "posture",
      "breath"
    ],
    "synonyms": [
      "open posture",
      "wide chest"
    ]
  },
  "Grounded Stance": {
    "description": "What is assumed is feet and legs that feel planted.",
    "visualBrief": "Two short verticals standing on one shared ground line. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "stance",
      "grounded",
      "feet",
      "posture"
    ],
    "synonyms": [
      "planted feet",
      "stable stance"
    ]
  },
  "Aligned Head": {
    "description": "The concept is the head balanced over the body.",
    "visualBrief": "A circle centered exactly above a vertical axis. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "head",
      "alignment",
      "posture",
      "balance"
    ],
    "synonyms": [
      "balanced head",
      "head alignment"
    ]
  },
  "Sleep Onset": {
    "description": "This sigil means the transition into sleep happening readily.",
    "visualBrief": "A bright mark dimming as it crosses a threshold line. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "sleep onset",
      "falling asleep",
      "night",
      "rest"
    ],
    "synonyms": [
      "fall asleep",
      "sleep start"
    ]
  },
  "Deep Rest": {
    "description": "It stands for rest that goes below light dozing.",
    "visualBrief": "Concentric rings growing quieter toward a dark-free center. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "deep rest",
      "sleep",
      "stillness",
      "restoration"
    ],
    "synonyms": [
      "deep sleep",
      "profound rest"
    ]
  },
  "Night Continuity": {
    "description": "This sigil means sleep that continues instead of breaking into pieces.",
    "visualBrief": "One unbroken night arc with no gaps. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "night continuity",
      "unbroken sleep",
      "rest"
    ],
    "synonyms": [
      "stay asleep",
      "continuous night"
    ]
  },
  "Morning Freshness": {
    "description": "It stands for waking already refreshed.",
    "visualBrief": "A small rising sun-form above a rested horizontal body. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "morning",
      "freshness",
      "waking",
      "rest"
    ],
    "synonyms": [
      "fresh morning",
      "rested wake"
    ]
  },
  "Restful Body": {
    "description": "The premise established here is the body itself able to rest, not only the mind.",
    "visualBrief": "A reclining curve fully supported underneath. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "restful body",
      "body rest",
      "sleep",
      "ease"
    ],
    "synonyms": [
      "body at rest",
      "physical rest"
    ]
  },
  "Sleep Depth": {
    "description": "The premise established here is depth of sleep rather than merely hours in bed.",
    "visualBrief": "A vertical well of nested arcs descending calmly. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "sleep depth",
      "deep sleep",
      "rest"
    ],
    "synonyms": [
      "sound sleep",
      "depth of rest"
    ]
  },
  "Quiet Night": {
    "description": "Symbolizes the assumption of a night without inner noise.",
    "visualBrief": "A wide dark-interval frame around one small still point. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "quiet night",
      "sleep",
      "silence",
      "rest"
    ],
    "synonyms": [
      "peaceful night",
      "silent night"
    ]
  },
  "Wake Ease": {
    "description": "This sigil means waking without a jolt.",
    "visualBrief": "A gentle upward curve that leaves the horizontal slowly. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "waking",
      "ease",
      "morning",
      "sleep"
    ],
    "synonyms": [
      "easy waking",
      "gentle wake"
    ]
  },
  "Stomach Ease": {
    "description": "The concept is the stomach resting, neither clenched nor overfull.",
    "visualBrief": "A rounded vessel with an even, unwrinkled outline. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "stomach",
      "ease",
      "digestion",
      "comfort"
    ],
    "synonyms": [
      "stomach comfort",
      "gastric ease"
    ]
  },
  "Appetite Balance": {
    "description": "Holds the assumption of appetite that matches need.",
    "visualBrief": "A scale reduced to two equal pans. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "appetite",
      "balance",
      "hunger",
      "digestion"
    ],
    "synonyms": [
      "balanced appetite",
      "even hunger"
    ]
  },
  "Gut Comfort": {
    "description": "This sigil means the gut feeling settled and comfortable.",
    "visualBrief": "A soft spiral that never pinches closed. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "gut",
      "comfort",
      "digestion",
      "belly"
    ],
    "synonyms": [
      "gut ease",
      "comfortable belly"
    ]
  },
  "Digestive Rhythm": {
    "description": "Symbolizes the assumption of digestion moving in its own timely sequence.",
    "visualBrief": "A procession of three forms, each completing the last. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "digestion",
      "rhythm",
      "timing",
      "gut"
    ],
    "synonyms": [
      "digestive pace",
      "gut rhythm"
    ]
  },
  "Abdominal Softness": {
    "description": "The premise established here is the abdomen able to soften.",
    "visualBrief": "A relaxed oval whose wall is drawn with a light stroke. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "abdomen",
      "softness",
      "belly",
      "ease"
    ],
    "synonyms": [
      "soft belly",
      "abdominal ease"
    ]
  },
  "Nourishment Uptake": {
    "description": "It stands for nourishment actually received, not only eaten.",
    "visualBrief": "An inward arrow dissolving into a center. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "nourishment",
      "uptake",
      "digestion",
      "receiving"
    ],
    "synonyms": [
      "absorb nourishment",
      "nutrient ease"
    ]
  },
  "Bowel Regularity": {
    "description": "What is assumed is a regular, unforced bowel rhythm.",
    "visualBrief": "A repeating wave of equal period. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "bowel",
      "regularity",
      "rhythm",
      "digestion"
    ],
    "synonyms": [
      "regular bowels",
      "digestive regularity"
    ]
  },
  "After-Meal Ease": {
    "description": "Holds the assumption of comfort after eating.",
    "visualBrief": "A settled circle following a small completed mark. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "after meal",
      "ease",
      "digestion",
      "comfort"
    ],
    "synonyms": [
      "post-meal comfort",
      "easy digestion"
    ]
  },
  "Knee Ease": {
    "description": "Symbolizes the assumption of knees that bend and bear weight comfortably.",
    "visualBrief": "A hinge drawn open at a natural angle. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "knee",
      "ease",
      "joint",
      "bend"
    ],
    "synonyms": [
      "knee comfort",
      "easy knees"
    ]
  },
  "Hip Mobility": {
    "description": "What is assumed is hips that can turn and stride.",
    "visualBrief": "A ball-and-socket reduced to a circle in a cup. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "hip",
      "mobility",
      "joint",
      "stride"
    ],
    "synonyms": [
      "mobile hips",
      "hip ease"
    ]
  },
  "Ankle Stability": {
    "description": "The premise established here is ankles steady under the body.",
    "visualBrief": "A small joint locked to a vertical above and a base below. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "ankle",
      "stability",
      "joint",
      "stance"
    ],
    "synonyms": [
      "stable ankles",
      "ankle support"
    ]
  },
  "Wrist Comfort": {
    "description": "It stands for wrists that move without complaint.",
    "visualBrief": "A narrow pivot between hand and forearm forms. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "wrist",
      "comfort",
      "joint",
      "hand"
    ],
    "synonyms": [
      "wrist ease",
      "comfortable wrists"
    ]
  },
  "Shoulder Mobility": {
    "description": "Pictures shoulders that can lift and circle freely as a settled state.",
    "visualBrief": "An arc sweeping around a shoulder pivot. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "shoulder",
      "mobility",
      "joint",
      "range"
    ],
    "synonyms": [
      "mobile shoulders",
      "shoulder range"
    ]
  },
  "Spine Mobility": {
    "description": "It stands for the spine able to flex as a whole.",
    "visualBrief": "A column of links that can curve without separating. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "spine",
      "mobility",
      "flex",
      "back"
    ],
    "synonyms": [
      "flexible spine",
      "spinal movement"
    ]
  },
  "Joint Glide": {
    "description": "The concept is joint surfaces that glide rather than grind.",
    "visualBrief": "Two parallel curves sliding past one another. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "joint glide",
      "joints",
      "smooth movement"
    ],
    "synonyms": [
      "smooth joints",
      "glide"
    ]
  },
  "Flexible Range": {
    "description": "It stands for available range without forcing the end.",
    "visualBrief": "An arc that stops short of a marked limit, still open. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "range",
      "flexibility",
      "joints",
      "mobility"
    ],
    "synonyms": [
      "range of motion",
      "flexible joints"
    ]
  },
  "Clear Vision": {
    "description": "This sigil means seeing that feels clear.",
    "visualBrief": "An eye-like lens with an unobstructed path through it. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "vision",
      "clarity",
      "eyes",
      "sight"
    ],
    "synonyms": [
      "clear sight",
      "visual clarity"
    ]
  },
  "Hearing Ease": {
    "description": "Symbolizes the assumption of hearing that is comfortable, not strained.",
    "visualBrief": "A spiral ear-form opening toward a quiet field. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "hearing",
      "ease",
      "ears",
      "sound"
    ],
    "synonyms": [
      "easy hearing",
      "comfortable listening"
    ]
  },
  "Touch Sensitivity": {
    "description": "It stands for touch that can notice without overwhelm.",
    "visualBrief": "A fingertip point meeting a fine texture of dots. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "touch",
      "sensitivity",
      "skin",
      "sensation"
    ],
    "synonyms": [
      "sensitive touch",
      "tactile ease"
    ]
  },
  "Taste Balance": {
    "description": "This sigil means taste that is vivid and not dulled.",
    "visualBrief": "A small tongue-like curve with three distinct marks. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "taste",
      "balance",
      "flavor",
      "senses"
    ],
    "synonyms": [
      "balanced taste",
      "flavor"
    ]
  },
  "Smell Clarity": {
    "description": "The premise established here is scent that registers clearly.",
    "visualBrief": "Two short nasal arcs leading to a clean point. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "smell",
      "clarity",
      "scent",
      "nose"
    ],
    "synonyms": [
      "clear smell",
      "olfactory clarity"
    ]
  },
  "Sensory Calm": {
    "description": "This sigil means the senses quiet enough to rest.",
    "visualBrief": "Five small marks dimmed to one shared stillness. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "sensory calm",
      "senses",
      "quiet",
      "rest"
    ],
    "synonyms": [
      "calm senses",
      "sensory rest"
    ]
  },
  "Eye Comfort": {
    "description": "This sigil means eyes that feel rested.",
    "visualBrief": "A lens outline with a soft, unstrained contour. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "eyes",
      "comfort",
      "vision",
      "rest"
    ],
    "synonyms": [
      "comfortable eyes",
      "eye ease"
    ]
  },
  "Ear Ease": {
    "description": "Symbolizes the assumption of ears that feel at ease.",
    "visualBrief": "A simple auricle curve without inner clutter. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "ears",
      "ease",
      "hearing",
      "comfort"
    ],
    "synonyms": [
      "ear comfort",
      "easy ears"
    ]
  },
  "Immune Readiness": {
    "description": "The concept is defenses available without a sense of alarm.",
    "visualBrief": "A shield outline that remains open at the center. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "immunity",
      "readiness",
      "defense",
      "resilience"
    ],
    "synonyms": [
      "immune readiness",
      "ready defense"
    ]
  },
  "Barrier Strength": {
    "description": "What is assumed is the body's boundaries able to hold.",
    "visualBrief": "A continuous outer ring with no breaks. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "barrier",
      "strength",
      "boundary",
      "immunity"
    ],
    "synonyms": [
      "body barrier",
      "protective boundary"
    ]
  },
  "Seasonal Ease": {
    "description": "The concept is the body meeting the season without strain.",
    "visualBrief": "A circle quartered into four calm, equal seasons. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "season",
      "ease",
      "immunity",
      "adaptation"
    ],
    "synonyms": [
      "seasonal comfort",
      "weather ease"
    ]
  },
  "Lymph Ease": {
    "description": "The premise established here is lymph moving rather than stagnating.",
    "visualBrief": "Slow branching streams draining toward one basin. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "lymph",
      "ease",
      "flow",
      "immunity"
    ],
    "synonyms": [
      "lymph flow",
      "lymphatic ease"
    ]
  },
  "Defense Reserve": {
    "description": "Holds the assumption of defensive capacity kept in reserve.",
    "visualBrief": "A second, quieter ring inside the first. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "defense",
      "reserve",
      "immunity",
      "capacity"
    ],
    "synonyms": [
      "immune reserve",
      "spare defense"
    ]
  },
  "Recovery Vigilance": {
    "description": "The premise established here is watchfulness during recovery that is not anxiety.",
    "visualBrief": "An eye-form set beside a resting arc, both calm. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "vigilance",
      "recovery",
      "immunity",
      "watch"
    ],
    "synonyms": [
      "watchful rest",
      "recovery awareness"
    ]
  },
  "Cellular Ease": {
    "description": "Holds the assumption of a sense of ease at the smallest bodily scale.",
    "visualBrief": "A field of identical calm cells with even spacing. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "cellular",
      "ease",
      "body",
      "immunity"
    ],
    "synonyms": [
      "cell ease",
      "cellular comfort"
    ]
  },
  "Resilient Body": {
    "description": "This sigil means a body that can meet demand and return.",
    "visualBrief": "A form pressed and then drawn back to its first shape. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "resilience",
      "body",
      "recovery",
      "strength"
    ],
    "synonyms": [
      "bodily resilience",
      "bounce back"
    ]
  },
  "Skin Comfort": {
    "description": "Symbolizes the assumption of skin that feels comfortable in itself.",
    "visualBrief": "An even outer contour with a quiet interior. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "skin",
      "comfort",
      "surface",
      "ease"
    ],
    "synonyms": [
      "comfortable skin",
      "skin ease"
    ]
  },
  "Even Complexion": {
    "description": "Pictures skin tone that reads as even as a settled state.",
    "visualBrief": "A field of equal facets with no darker clot. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "complexion",
      "even",
      "skin",
      "tone"
    ],
    "synonyms": [
      "even skin",
      "balanced complexion"
    ]
  },
  "Skin Suppleness": {
    "description": "Holds the assumption of skin that can flex and return.",
    "visualBrief": "A folded ribbon that does not crease into a break. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "suppleness",
      "skin",
      "flexibility",
      "comfort"
    ],
    "synonyms": [
      "supple skin",
      "skin flexibility"
    ]
  },
  "Surface Calm": {
    "description": "The concept is the skin surface quiet, not reactive.",
    "visualBrief": "A flat horizon of skin suggested by one smooth band. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "surface",
      "calm",
      "skin",
      "quiet"
    ],
    "synonyms": [
      "calm skin",
      "quiet surface"
    ]
  },
  "Skin Warmth": {
    "description": "Symbolizes the assumption of a comfortable warmth in the skin.",
    "visualBrief": "A thin outer halo that does not become a background plate. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "skin warmth",
      "warmth",
      "surface",
      "comfort"
    ],
    "synonyms": [
      "warm skin",
      "surface warmth"
    ]
  },
  "Dermal Ease": {
    "description": "Symbolizes the assumption of the dermis itself at ease.",
    "visualBrief": "A layered band, outer and inner, both unruffled. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "dermis",
      "skin",
      "ease",
      "layers"
    ],
    "synonyms": [
      "dermal comfort",
      "skin layers"
    ]
  },
  "Physical Comfort": {
    "description": "The premise established here is the body comfortable as a whole.",
    "visualBrief": "One settled figure-like geometry, symmetrical and unforced. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "physical comfort",
      "body",
      "ease",
      "rest"
    ],
    "synonyms": [
      "bodily comfort",
      "whole-body ease"
    ]
  },
  "Ease of Movement": {
    "description": "It stands for movement available without a preparatory wince.",
    "visualBrief": "A path of three footprints reduced to clean chevrons. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "movement",
      "ease",
      "mobility",
      "body"
    ],
    "synonyms": [
      "easy movement",
      "free motion"
    ]
  },
  "Bodily Quiet": {
    "description": "Holds the assumption of the body quiet, without background complaint.",
    "visualBrief": "A still vertical inside a wide margin of empty space. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "bodily quiet",
      "stillness",
      "comfort",
      "body"
    ],
    "synonyms": [
      "quiet body",
      "physical quiet"
    ]
  },
  "Somatic Ease": {
    "description": "The premise established here is ease felt from the inside of the body.",
    "visualBrief": "An inner contour glowing within a lighter outer form. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "somatic",
      "ease",
      "inner body",
      "comfort"
    ],
    "synonyms": [
      "felt sense",
      "inner ease"
    ]
  },
  "Rested Muscles": {
    "description": "Holds the assumption of muscles that have actually rested.",
    "visualBrief": "Bands lying horizontal, no longer lifted into effort. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "rested muscles",
      "muscles",
      "rest",
      "recovery"
    ],
    "synonyms": [
      "muscle rest",
      "rested body"
    ]
  },
  "Diaphragm Ease": {
    "description": "Symbolizes the assumption of comfortable, harmonious breathing, with the diaphragm moving in a balanced and relaxed rhythm.",
    "visualBrief": "A luminous central arc expanding gently between symmetrical flowing curves, representing the natural rhythm of breathing. Clean geometric construction, balanced negative space, and a transparent background.",
    "keywords": [
      "diaphragm",
      "breathing",
      "breath",
      "relaxation",
      "respiratory comfort",
      "rhythmic movement",
      "physical ease"
    ],
    "synonyms": [
      "easy breath",
      "relaxed diaphragm"
    ]
  },
  "Nasal Clarity": {
    "description": "Symbolizes an assumption of clear, comfortable nasal breathing and an effortless sense of airflow.",
    "visualBrief": "Two symmetrical channels of flowing geometric lines opening into a clear central passage, representing balanced airflow.",
    "keywords": [
      "nasal breathing",
      "airflow",
      "clarity",
      "nose",
      "unobstructed breath",
      "comfort"
    ],
    "synonyms": [
      "clear nose",
      "open airway"
    ]
  },
  "Warm Hands": {
    "description": "Symbolizes the assumption of comfortable warmth and vitality extending into the hands.",
    "visualBrief": "A central radiating motif branching into five balanced pathways, suggesting warmth extending outward toward the fingers.",
    "keywords": [
      "warm hands",
      "warmth",
      "vitality",
      "circulation",
      "fingers",
      "comfort"
    ],
    "synonyms": [
      "hand warmth",
      "warm palms"
    ]
  },
  "Quiet Joy": {
    "description": "Pictures joy that does not need to announce itself as a settled state.",
    "visualBrief": "A small bright point held inside a wide calm circle. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "quiet joy",
      "joy",
      "contentment",
      "emotion"
    ],
    "synonyms": [
      "soft joy",
      "inward happiness"
    ]
  },
  "Warm Delight": {
    "description": "It stands for delight that feels warm rather than sharp.",
    "visualBrief": "A sunburst reduced to six gentle rays. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "delight",
      "warmth",
      "joy",
      "pleasure"
    ],
    "synonyms": [
      "warm joy",
      "pleasant glow"
    ]
  },
  "Lightness": {
    "description": "What is assumed is an emotional lightness, as if weight has lifted.",
    "visualBrief": "A form hovering above its own faint shadow line. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "lightness",
      "joy",
      "ease",
      "mood"
    ],
    "synonyms": [
      "light heart",
      "emotional lift"
    ]
  },
  "Cheer": {
    "description": "This sigil means a straightforward cheerful mood.",
    "visualBrief": "Three rising marks like a simple smile geometry, without a face. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "cheer",
      "mood",
      "joy",
      "brightness"
    ],
    "synonyms": [
      "cheerful",
      "good cheer"
    ]
  },
  "Gladness": {
    "description": "It stands for gladness about what is already here.",
    "visualBrief": "An open hand-like fan receiving a single gift mark. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "gladness",
      "joy",
      "appreciation",
      "mood"
    ],
    "synonyms": [
      "glad",
      "simple gladness"
    ]
  },
  "Bright Mood": {
    "description": "The premise established here is a mood that is bright without becoming frantic.",
    "visualBrief": "A clear star of few points on an empty field. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "bright mood",
      "mood",
      "joy",
      "clarity"
    ],
    "synonyms": [
      "brightness",
      "upbeat mood"
    ]
  },
  "Easy Laughter": {
    "description": "The concept is laughter that comes easily.",
    "visualBrief": "A ripple of short arcs, loose and repeating. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "laughter",
      "ease",
      "joy",
      "play"
    ],
    "synonyms": [
      "easy laugh",
      "light laughter"
    ]
  },
  "Contentment Spark": {
    "description": "It stands for a spark of contentment rather than a search for more.",
    "visualBrief": "One ember-dot inside a completed ring. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "contentment",
      "spark",
      "joy",
      "enough"
    ],
    "synonyms": [
      "content",
      "satisfied spark"
    ]
  },
  "Inner Quiet": {
    "description": "The concept is quiet that is inside, not merely a silent room.",
    "visualBrief": "A still point with a wide unfilled margin. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "inner quiet",
      "peace",
      "stillness",
      "calm"
    ],
    "synonyms": [
      "inward quiet",
      "inner peace"
    ]
  },
  "Settled Feeling": {
    "description": "What is assumed is a feeling that has settled and stopped shifting.",
    "visualBrief": "A low horizontal bowl, level and full. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "settled",
      "feeling",
      "peace",
      "calm"
    ],
    "synonyms": [
      "settled mood",
      "emotional settle"
    ]
  },
  "Soft Peace": {
    "description": "It stands for peace that is soft rather than stern.",
    "visualBrief": "Rounded corners on a square of rest. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "soft peace",
      "peace",
      "gentleness",
      "calm"
    ],
    "synonyms": [
      "gentle peace",
      "tender calm"
    ]
  },
  "Emotional Stillness": {
    "description": "This sigil means stillness in the feelings themselves.",
    "visualBrief": "A circle with no internal motion marks. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "stillness",
      "emotion",
      "peace",
      "quiet"
    ],
    "synonyms": [
      "still feeling",
      "emotional calm"
    ]
  },
  "Calm Heart": {
    "description": "It stands for the heart-feeling calm.",
    "visualBrief": "A heart-like double curve drawn slowly and evenly. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "calm heart",
      "heart",
      "peace",
      "emotion"
    ],
    "synonyms": [
      "heart calm",
      "settled heart"
    ]
  },
  "Unhurried Mood": {
    "description": "What is assumed is a mood that is not rushing.",
    "visualBrief": "Widely spaced beats along a slow arc. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "unhurried",
      "mood",
      "pace",
      "peace"
    ],
    "synonyms": [
      "slow mood",
      "unrushed feeling"
    ]
  },
  "Gentle Rest": {
    "description": "The premise established here is rest offered gently to the feelings.",
    "visualBrief": "A reclining arc supported by a second curve. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "gentle rest",
      "rest",
      "peace",
      "ease"
    ],
    "synonyms": [
      "soft rest",
      "emotional rest"
    ]
  },
  "Peaceful Presence": {
    "description": "Holds the assumption of presence that feels peaceful to inhabit.",
    "visualBrief": "A standing oval, symmetrical and unarmed. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "peaceful presence",
      "presence",
      "peace",
      "being"
    ],
    "synonyms": [
      "calm presence",
      "peaceful bearing"
    ]
  },
  "Steady Courage": {
    "description": "What is assumed is courage that does not spike and vanish.",
    "visualBrief": "A vertical standard that stays upright in a side wind-mark. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "courage",
      "steady",
      "bravery",
      "emotion"
    ],
    "synonyms": [
      "steady brave",
      "lasting courage"
    ]
  },
  "Brave Heart": {
    "description": "The premise established here is a heart willing to stay open while afraid.",
    "visualBrief": "A heart form with an open center, not a shield. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "brave heart",
      "courage",
      "heart",
      "willingness"
    ],
    "synonyms": [
      "bravery",
      "open courage"
    ]
  },
  "Willing Step": {
    "description": "It stands for the willingness to take the next step.",
    "visualBrief": "A single footprint chevron aimed forward. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "willing step",
      "courage",
      "action",
      "forward"
    ],
    "synonyms": [
      "next step",
      "willingness"
    ]
  },
  "Emotional Backbone": {
    "description": "It stands for an inner backbone for feeling, not rigidity.",
    "visualBrief": "A spine of beads that can bend and still hold. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "backbone",
      "courage",
      "steadiness",
      "emotion"
    ],
    "synonyms": [
      "inner backbone",
      "emotional strength"
    ]
  },
  "Courageous Calm": {
    "description": "This sigil means calm that coexists with courage.",
    "visualBrief": "A still circle beside a forward chevron. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "courageous calm",
      "courage",
      "calm",
      "bravery"
    ],
    "synonyms": [
      "calm bravery",
      "quiet courage"
    ]
  },
  "Open Bravery": {
    "description": "Holds the assumption of bravery that stays open rather than armored.",
    "visualBrief": "An open gate shape, not a closed wall. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "open bravery",
      "courage",
      "openness"
    ],
    "synonyms": [
      "unarmored courage",
      "brave openness"
    ]
  },
  "Quiet Boldness": {
    "description": "Symbolizes the assumption of boldness that does not need volume.",
    "visualBrief": "A small firm square advanced one step from the center. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "quiet boldness",
      "boldness",
      "courage",
      "calm"
    ],
    "synonyms": [
      "quiet bold",
      "understated courage"
    ]
  },
  "Heartened Feeling": {
    "description": "Pictures the feeling of being heartened as a settled state.",
    "visualBrief": "A dim form brightening along its upper edge. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "heartened",
      "encouragement",
      "feeling",
      "courage"
    ],
    "synonyms": [
      "encouraged",
      "lifted heart"
    ]
  },
  "Tender Grief": {
    "description": "It stands for grief that is allowed to be tender.",
    "visualBrief": "A drooping arc held by a supporting line. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "grief",
      "tenderness",
      "sorrow",
      "emotion"
    ],
    "synonyms": [
      "tender sorrow",
      "gentle grief"
    ]
  },
  "Gentle Sorrow": {
    "description": "Holds the assumption of sorrow met gently.",
    "visualBrief": "A single falling curve that lands, rather than breaking. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "sorrow",
      "gentle",
      "grief",
      "sadness"
    ],
    "synonyms": [
      "soft sorrow",
      "gentle grief"
    ]
  },
  "Honored Loss": {
    "description": "This sigil means loss that is honored instead of hidden.",
    "visualBrief": "A small empty place framed with care. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "loss",
      "honored",
      "grief",
      "memory"
    ],
    "synonyms": [
      "honored grief",
      "respected loss"
    ]
  },
  "Soft Sadness": {
    "description": "Holds the assumption of sadness that stays soft.",
    "visualBrief": "A mist of fine dots gathered low in the frame. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "sadness",
      "soft",
      "grief",
      "feeling"
    ],
    "synonyms": [
      "soft sad",
      "quiet sadness"
    ]
  },
  "Grief Ease": {
    "description": "Pictures grief that has room, so it is not jammed shut as a settled state.",
    "visualBrief": "An open channel through which a dark curve can pass. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "grief ease",
      "grief",
      "space",
      "feeling"
    ],
    "synonyms": [
      "room for grief",
      "grief relief"
    ]
  },
  "Mourning Quiet": {
    "description": "This sigil means mourning given quiet.",
    "visualBrief": "A low lamp-form, small and unflickering. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "mourning",
      "quiet",
      "grief",
      "stillness"
    ],
    "synonyms": [
      "quiet mourning",
      "mourning rest"
    ]
  },
  "Warm Affection": {
    "description": "Pictures affection that feels warm as a settled state.",
    "visualBrief": "Two forms leaning toward each other without merging. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "affection",
      "warmth",
      "love",
      "closeness"
    ],
    "synonyms": [
      "warm love",
      "affectionate"
    ]
  },
  "Kind Regard": {
    "description": "What is assumed is regard that is kind.",
    "visualBrief": "An eye-form whose gaze line is soft, not a stare. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "kind regard",
      "kindness",
      "love",
      "seeing"
    ],
    "synonyms": [
      "kindness",
      "gentle regard"
    ]
  },
  "Loving Presence": {
    "description": "Pictures presence that loves without grabbing as a settled state.",
    "visualBrief": "A standing form with open arms reduced to two curves. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "loving presence",
      "love",
      "presence",
      "care"
    ],
    "synonyms": [
      "loving",
      "present love"
    ]
  },
  "Tender Care": {
    "description": "This sigil means care that is tender.",
    "visualBrief": "A larger curve sheltering a smaller one. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "tender care",
      "care",
      "love",
      "protection"
    ],
    "synonyms": [
      "tenderness",
      "caring"
    ]
  },
  "Open Heart": {
    "description": "Holds the assumption of a heart that can stay open.",
    "visualBrief": "A heart outline left unlatched at the top. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "open heart",
      "love",
      "openness",
      "heart"
    ],
    "synonyms": [
      "heart open",
      "openheartedness"
    ]
  },
  "Fondness": {
    "description": "The premise established here is simple fondness.",
    "visualBrief": "Two small marks sharing one baseline. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "fondness",
      "love",
      "affection",
      "warmth"
    ],
    "synonyms": [
      "fond",
      "liking"
    ]
  },
  "Devotion": {
    "description": "Pictures devotion that is steady as a settled state.",
    "visualBrief": "A path of repeated small offerings toward one center. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "devotion",
      "love",
      "steadiness",
      "commitment"
    ],
    "synonyms": [
      "devoted",
      "steady love"
    ]
  },
  "Companionship": {
    "description": "The premise established here is companionship between equals.",
    "visualBrief": "Two equal figures sharing a path, neither ahead. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "companionship",
      "company",
      "love",
      "together"
    ],
    "synonyms": [
      "companion",
      "alongside"
    ]
  },
  "Emotional Trust": {
    "description": "It stands for trust felt emotionally, not only decided.",
    "visualBrief": "An open palm-form under a descending mark. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "emotional trust",
      "trust",
      "safety",
      "feeling"
    ],
    "synonyms": [
      "felt trust",
      "trusting heart"
    ]
  },
  "Safe Feeling": {
    "description": "Pictures the feeling of being safe as a settled state.",
    "visualBrief": "A shelter arc over a still point. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "safe feeling",
      "safety",
      "trust",
      "calm"
    ],
    "synonyms": [
      "feeling safe",
      "emotional safety"
    ]
  },
  "Relational Ease": {
    "description": "Pictures ease between people as a settled state.",
    "visualBrief": "Two circles with a clear, unstrained gap and a light link. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "relational ease",
      "relationship",
      "trust",
      "ease"
    ],
    "synonyms": [
      "easy relating",
      "relationship ease"
    ]
  },
  "Open Trust": {
    "description": "What is assumed is trust that remains open.",
    "visualBrief": "A gate drawn open, hinged and unforced. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "open trust",
      "trust",
      "openness",
      "safety"
    ],
    "synonyms": [
      "trusting",
      "open confidence"
    ]
  },
  "Steady Bond": {
    "description": "What is assumed is a bond that holds steady.",
    "visualBrief": "Two rings interlocked once, not tangled. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "bond",
      "steady",
      "trust",
      "relationship"
    ],
    "synonyms": [
      "steady tie",
      "lasting bond"
    ]
  },
  "Reassurance": {
    "description": "What is assumed is reassurance received.",
    "visualBrief": "A second outline arriving around a smaller uncertain one and calming it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "reassurance",
      "trust",
      "comfort",
      "safety"
    ],
    "synonyms": [
      "reassured",
      "comforted"
    ]
  },
  "Belonging": {
    "description": "The concept is a sense of belonging.",
    "visualBrief": "A circle of marks with one mark clearly included. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "belonging",
      "trust",
      "inclusion",
      "together"
    ],
    "synonyms": [
      "belong",
      "included"
    ]
  },
  "Welcomed Feeling": {
    "description": "Symbolizes the assumption of the feeling of being welcomed.",
    "visualBrief": "An opening that widens toward the arriving mark. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "welcomed",
      "welcome",
      "trust",
      "belonging"
    ],
    "synonyms": [
      "welcome",
      "felt welcome"
    ]
  },
  "Clean Anger": {
    "description": "What is assumed is anger that is clean, not corrosive.",
    "visualBrief": "A sharp chevron that stays inside its own boundary. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "clean anger",
      "anger",
      "boundary",
      "clarity"
    ],
    "synonyms": [
      "clear anger",
      "clean heat"
    ]
  },
  "Boundaried Heat": {
    "description": "It stands for heat that knows its boundary.",
    "visualBrief": "A warm core stopped by a firm outer line. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "boundary",
      "heat",
      "anger",
      "limit"
    ],
    "synonyms": [
      "bounded anger",
      "contained heat"
    ]
  },
  "Anger Clarity": {
    "description": "The concept is anger that clarifies rather than fogs.",
    "visualBrief": "A red-less angular mark with a clear direction. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "anger",
      "clarity",
      "feeling",
      "direction"
    ],
    "synonyms": [
      "clear anger",
      "anger understood"
    ]
  },
  "Cooled Temper": {
    "description": "It stands for a temper that has cooled without going numb.",
    "visualBrief": "A once-sharp peak lowered into a stable mesa. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "temper",
      "cooled",
      "anger",
      "calm"
    ],
    "synonyms": [
      "cooler temper",
      "settled anger"
    ]
  },
  "Assertive Heat": {
    "description": "This sigil means heat that can assert without attacking.",
    "visualBrief": "A forward block that stops at a marked line. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "assertive",
      "heat",
      "boundary",
      "anger"
    ],
    "synonyms": [
      "assertion",
      "firm heat"
    ]
  },
  "Released Frustration": {
    "description": "What is assumed is frustration that has been released.",
    "visualBrief": "A compressed spring drawn after it has opened. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "frustration",
      "release",
      "anger",
      "letting go"
    ],
    "synonyms": [
      "released anger",
      "let go"
    ]
  },
  "Shame Softening": {
    "description": "Symbolizes the assumption of shame that is softening.",
    "visualBrief": "A hunched form slowly opening its shoulders. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "shame",
      "softening",
      "emotion",
      "release"
    ],
    "synonyms": [
      "shame ease",
      "softer shame"
    ]
  },
  "Self-Welcome": {
    "description": "What is assumed is welcoming oneself.",
    "visualBrief": "A gate turned inward toward the center mark. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "self-welcome",
      "shame",
      "acceptance",
      "self"
    ],
    "synonyms": [
      "welcome self",
      "self acceptance"
    ]
  },
  "Unhidden Feeling": {
    "description": "It stands for a feeling no longer hidden.",
    "visualBrief": "A veil line lifted off a simple form. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "unhidden",
      "feeling",
      "shame",
      "honesty"
    ],
    "synonyms": [
      "not hidden",
      "revealed feeling"
    ]
  },
  "Dignity": {
    "description": "The concept is dignity restored.",
    "visualBrief": "A figure standing at full height, simple and unornamented. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "dignity",
      "self",
      "worth",
      "shame"
    ],
    "synonyms": [
      "self-dignity",
      "worth"
    ]
  },
  "Self-Kindness": {
    "description": "This sigil means kindness directed toward oneself.",
    "visualBrief": "A curve that turns back and supports its own center. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "self-kindness",
      "kindness",
      "shame",
      "care"
    ],
    "synonyms": [
      "kind to self",
      "self-compassion"
    ]
  },
  "Released Embarrassment": {
    "description": "It stands for embarrassment that has been set down.",
    "visualBrief": "A small blush-mark left outside the main form. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "embarrassment",
      "release",
      "shame",
      "ease"
    ],
    "synonyms": [
      "less embarrassment",
      "embarrassment released"
    ]
  },
  "Thankfulness": {
    "description": "This sigil means thankfulness as a feeling, not a performance.",
    "visualBrief": "Two hands-as-curves offering upward a single point. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "thankfulness",
      "gratitude",
      "thanks",
      "appreciation"
    ],
    "synonyms": [
      "thankful",
      "thanks"
    ]
  },
  "Appreciative Mood": {
    "description": "This sigil means a mood that appreciates.",
    "visualBrief": "An eye-form noticing a small bright object. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "appreciation",
      "mood",
      "gratitude",
      "noticing"
    ],
    "synonyms": [
      "appreciative",
      "grateful mood"
    ]
  },
  "Grateful Heart": {
    "description": "The premise established here is gratitude felt in the heart.",
    "visualBrief": "A heart form containing a small received star. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "grateful heart",
      "gratitude",
      "heart",
      "thanks"
    ],
    "synonyms": [
      "grateful",
      "heartfelt thanks"
    ]
  },
  "Noticing Gifts": {
    "description": "The premise established here is the act of noticing what is given.",
    "visualBrief": "A frame that crops toward one overlooked small mark. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "noticing",
      "gifts",
      "gratitude",
      "attention"
    ],
    "synonyms": [
      "notice gifts",
      "see the gift"
    ]
  },
  "Quiet Thanks": {
    "description": "Holds the assumption of thanks given quietly.",
    "visualBrief": "A small bow-like arc, understated. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "quiet thanks",
      "gratitude",
      "humility",
      "thanks"
    ],
    "synonyms": [
      "quiet gratitude",
      "soft thanks"
    ]
  },
  "Grateful Ease": {
    "description": "Holds the assumption of gratitude that eases the feeling.",
    "visualBrief": "A tight knot replaced by an open thankful curve. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "grateful ease",
      "gratitude",
      "ease",
      "thanks"
    ],
    "synonyms": [
      "grateful relief",
      "thanks and ease"
    ]
  },
  "Gentle Hope": {
    "description": "Holds the assumption of hope that is gentle, not desperate.",
    "visualBrief": "A thin dawn line, low and unforced. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "gentle hope",
      "hope",
      "dawn",
      "future"
    ],
    "synonyms": [
      "soft hope",
      "quiet hope"
    ]
  },
  "Forward Feeling": {
    "description": "Holds the assumption of a feeling oriented forward.",
    "visualBrief": "A chevron ahead of a standing mark. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "forward",
      "hope",
      "future",
      "feeling"
    ],
    "synonyms": [
      "looking forward",
      "ahead"
    ]
  },
  "Hopeful Mood": {
    "description": "Pictures a mood colored by hope as a settled state.",
    "visualBrief": "A rising arc that has not yet become a promise-seal. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "hopeful mood",
      "hope",
      "mood",
      "future"
    ],
    "synonyms": [
      "hopeful",
      "hopeful feeling"
    ]
  },
  "Dawn Feeling": {
    "description": "Pictures the feeling of dawn as a settled state.",
    "visualBrief": "A horizon and a first small light, nothing more. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "dawn",
      "hope",
      "morning",
      "beginning"
    ],
    "synonyms": [
      "new dawn",
      "dawn mood"
    ]
  },
  "Expectant Calm": {
    "description": "Holds the assumption of expectant, and still calm.",
    "visualBrief": "A waiting circle with one open side toward what comes. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "expectant",
      "calm",
      "hope",
      "waiting"
    ],
    "synonyms": [
      "calm expectation",
      "patient hope"
    ]
  },
  "Renewed Hope": {
    "description": "What is assumed is hope renewed after it had thinned.",
    "visualBrief": "A faded arc redrawn in a stronger second stroke. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "renewed hope",
      "hope",
      "renewal",
      "future"
    ],
    "synonyms": [
      "hope again",
      "restored hope"
    ]
  },
  "Quiet Awe": {
    "description": "What is assumed is awe that makes a person quiet.",
    "visualBrief": "A tiny figure-mark before a much larger simple form. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "quiet awe",
      "awe",
      "wonder",
      "humility"
    ],
    "synonyms": [
      "hushed awe",
      "silent wonder"
    ]
  },
  "Wonder": {
    "description": "It stands for wonder itself.",
    "visualBrief": "An open circle with a questionless bright center. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "wonder",
      "awe",
      "curiosity",
      "feeling"
    ],
    "synonyms": [
      "wondering",
      "amazement"
    ]
  },
  "Reverent Feeling": {
    "description": "The premise established here is a reverent feeling.",
    "visualBrief": "A bowed arc before an upright axis. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "reverence",
      "awe",
      "respect",
      "feeling"
    ],
    "synonyms": [
      "reverent",
      "respectful awe"
    ]
  },
  "Vastness": {
    "description": "Pictures a sense of vastness as a settled state.",
    "visualBrief": "A small center inside an intentionally large empty field. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "vastness",
      "awe",
      "space",
      "scale"
    ],
    "synonyms": [
      "vast",
      "immensity"
    ]
  },
  "Humble Wonder": {
    "description": "This sigil means wonder that humbles.",
    "visualBrief": "A lowered mark looking toward a higher light. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "humble wonder",
      "humility",
      "wonder",
      "awe"
    ],
    "synonyms": [
      "humble awe",
      "small before large"
    ]
  },
  "Inspired Awe": {
    "description": "Pictures awe that inspires rather than freezes as a settled state.",
    "visualBrief": "A large form sending one clean spark toward a smaller ready mark. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "inspired awe",
      "awe",
      "inspiration",
      "wonder"
    ],
    "synonyms": [
      "inspiring awe",
      "awed and moved"
    ]
  },
  "Focused Attention": {
    "description": "What is assumed is attention gathered on one chosen thing.",
    "visualBrief": "A ring of marks dimmed except one bright spoke. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "focused attention",
      "attention",
      "focus",
      "mind"
    ],
    "synonyms": [
      "focus",
      "gathered attention"
    ]
  },
  "Clear Thinking": {
    "description": "Symbolizes the assumption of thinking that is clear rather than muddy.",
    "visualBrief": "A path of separate thoughts with space between them. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "clear thinking",
      "thought",
      "clarity",
      "mind"
    ],
    "synonyms": [
      "clear thought",
      "lucid thinking"
    ]
  },
  "Mental Quiet": {
    "description": "What is assumed is quiet in the mind.",
    "visualBrief": "An empty circle where chatter-marks have been removed. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "mental quiet",
      "mind",
      "quiet",
      "stillness"
    ],
    "synonyms": [
      "quiet mind",
      "mental stillness"
    ]
  },
  "Uncluttered Mind": {
    "description": "Holds the assumption of a mind no longer cluttered.",
    "visualBrief": "A field with a few kept marks and the rest cleared. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "uncluttered",
      "mind",
      "clarity",
      "space"
    ],
    "synonyms": [
      "clear mind",
      "uncluttered thought"
    ]
  },
  "Sharp Notice": {
    "description": "The premise established here is noticing that is sharp.",
    "visualBrief": "A fine pointer meeting an exact point. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "notice",
      "sharp",
      "attention",
      "detail"
    ],
    "synonyms": [
      "sharp attention",
      "precise notice"
    ]
  },
  "Lucid Thought": {
    "description": "The concept is a thought that is lucid.",
    "visualBrief": "A single transparent pane with one clean idea-mark. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "lucid",
      "thought",
      "clarity",
      "mind"
    ],
    "synonyms": [
      "lucidity",
      "clear idea"
    ]
  },
  "Ordered Attention": {
    "description": "Symbolizes the assumption of attention placed in an order.",
    "visualBrief": "Three targets numbered by position, not by digits drawn as text. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "ordered attention",
      "order",
      "attention",
      "sequence"
    ],
    "synonyms": [
      "attention order",
      "ranked focus"
    ]
  },
  "Calm Focus": {
    "description": "The premise established here is focus that stays calm.",
    "visualBrief": "A steady ring around one point, without jitter marks. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "calm focus",
      "focus",
      "calm",
      "attention"
    ],
    "synonyms": [
      "calm attention",
      "steady focus"
    ]
  },
  "Willing Study": {
    "description": "This sigil means study undertaken willingly.",
    "visualBrief": "An open book-form reduced to two facing curves. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "study",
      "willingness",
      "learning",
      "mind"
    ],
    "synonyms": [
      "willing learner",
      "ready study"
    ]
  },
  "Skill Uptake": {
    "description": "Pictures a skill actually being taken up as a settled state.",
    "visualBrief": "A small pattern copied cleanly beside its model. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "skill",
      "uptake",
      "learning",
      "practice"
    ],
    "synonyms": [
      "learn a skill",
      "skill learning"
    ]
  },
  "Curious Mind": {
    "description": "Symbolizes the assumption of a mind that is curious.",
    "visualBrief": "A spiral that keeps a way in and a way out. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "curiosity",
      "mind",
      "learning",
      "inquiry"
    ],
    "synonyms": [
      "curious",
      "inquiring mind"
    ]
  },
  "Practice Readiness": {
    "description": "Holds the assumption of readiness to practice.",
    "visualBrief": "Tools-as-geometry laid out before a starting line. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "practice",
      "readiness",
      "learning",
      "preparation"
    ],
    "synonyms": [
      "ready to practice",
      "practice set"
    ]
  },
  "Recall Ease": {
    "description": "What is assumed is recall that comes with ease.",
    "visualBrief": "A stored mark returning along a short unobstructed path. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "recall",
      "ease",
      "memory",
      "learning"
    ],
    "synonyms": [
      "easy recall",
      "remember easily"
    ]
  },
  "Learning Rhythm": {
    "description": "It stands for learning that has a rhythm.",
    "visualBrief": "Repeated practice marks at an even interval. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "learning rhythm",
      "practice",
      "pace",
      "study"
    ],
    "synonyms": [
      "study rhythm",
      "practice cadence"
    ]
  },
  "Teachable Mind": {
    "description": "What is assumed is a mind that can be taught.",
    "visualBrief": "An open gate between a teacher-mark and a learner-mark. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "teachable",
      "learning",
      "mind",
      "openness"
    ],
    "synonyms": [
      "able to learn",
      "teachable"
    ]
  },
  "Study Calm": {
    "description": "Holds the assumption of calm while studying.",
    "visualBrief": "A desk-line and a single page-form, both still. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "study calm",
      "study",
      "calm",
      "learning"
    ],
    "synonyms": [
      "calm study",
      "quiet learning"
    ]
  },
  "Working Memory": {
    "description": "The concept is memory available while working.",
    "visualBrief": "A small tray of three held marks, none dropped. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "working memory",
      "memory",
      "hold",
      "mind"
    ],
    "synonyms": [
      "held in mind",
      "short-term memory"
    ]
  },
  "Name Recall": {
    "description": "Pictures recalling a name as a settled state.",
    "visualBrief": "A person-mark linked to a distinct name-token that is not a letter. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "name recall",
      "memory",
      "names",
      "recognition"
    ],
    "synonyms": [
      "remember names",
      "name memory"
    ]
  },
  "Place Memory": {
    "description": "The concept is remembering a place.",
    "visualBrief": "A simple map-corner with one remembered point. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "place memory",
      "memory",
      "place",
      "location"
    ],
    "synonyms": [
      "remember places",
      "place recall"
    ]
  },
  "Sequence Memory": {
    "description": "The concept is remembering a sequence.",
    "visualBrief": "Four beads on a string in a fixed order. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "sequence",
      "memory",
      "order",
      "recall"
    ],
    "synonyms": [
      "remember order",
      "sequential memory"
    ]
  },
  "Gentle Recall": {
    "description": "Symbolizes the assumption of recall that is gentle, not forced.",
    "visualBrief": "A memory-mark drifting back rather than being hooked. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "gentle recall",
      "memory",
      "ease",
      "remembering"
    ],
    "synonyms": [
      "soft recall",
      "easy remembering"
    ]
  },
  "Memory Quiet": {
    "description": "This sigil means memory quiet enough not to intrude.",
    "visualBrief": "Stored marks set behind a calm screen. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "memory quiet",
      "memory",
      "rest",
      "mind"
    ],
    "synonyms": [
      "quiet memory",
      "memories at rest"
    ]
  },
  "Retained Detail": {
    "description": "Symbolizes the assumption of a detail that is retained.",
    "visualBrief": "One small distinct mark kept when larger ones fade. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "detail",
      "memory",
      "retention",
      "recall"
    ],
    "synonyms": [
      "kept detail",
      "retained memory"
    ]
  },
  "Clear Choice": {
    "description": "It stands for a choice that is clear.",
    "visualBrief": "Two paths and one of them lit. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "clear choice",
      "decision",
      "choice",
      "clarity"
    ],
    "synonyms": [
      "clear decision",
      "chosen path"
    ]
  },
  "Decision Calm": {
    "description": "The premise established here is calm at the moment of deciding.",
    "visualBrief": "A still point between two options. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "decision calm",
      "decision",
      "calm",
      "choice"
    ],
    "synonyms": [
      "calm decision",
      "settled choosing"
    ]
  },
  "Weighed Option": {
    "description": "Symbolizes the assumption of an option that has been weighed.",
    "visualBrief": "A balance with two different, fully drawn weights. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "weighed option",
      "decision",
      "discernment",
      "choice"
    ],
    "synonyms": [
      "weighing",
      "considered option"
    ]
  },
  "Timely Choice": {
    "description": "Symbolizes the assumption of a choice made at the right time.",
    "visualBrief": "A mark stepping through a narrow open gate. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "timely choice",
      "timing",
      "decision",
      "choice"
    ],
    "synonyms": [
      "choice in time",
      "opportune decision"
    ]
  },
  "Settled Decision": {
    "description": "This sigil means a decision that stays settled.",
    "visualBrief": "A check-like angle cut in geometry, not a letter, set into a base. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "settled decision",
      "decision",
      "commitment",
      "choice"
    ],
    "synonyms": [
      "decision made",
      "settled choice"
    ]
  },
  "Discernment": {
    "description": "What is assumed is discernment between similar things.",
    "visualBrief": "Two close forms, one edge of difference clearly drawn. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "discernment",
      "decision",
      "distinction",
      "clarity"
    ],
    "synonyms": [
      "discern",
      "tell apart"
    ]
  },
  "Priority Sense": {
    "description": "What is assumed is a sense of what comes first.",
    "visualBrief": "A stack with one item clearly on top. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "priority",
      "decision",
      "order",
      "focus"
    ],
    "synonyms": [
      "priorities",
      "what first"
    ]
  },
  "Choice Ease": {
    "description": "It stands for choosing without agony.",
    "visualBrief": "A simple fork with a relaxed selected branch. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "choice ease",
      "decision",
      "ease",
      "options"
    ],
    "synonyms": [
      "easy choice",
      "choosing easily"
    ]
  },
  "Creative Image": {
    "description": "Pictures an image arising creatively as a settled state.",
    "visualBrief": "A seed-dot opening into an unexpected but balanced form. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "creative image",
      "imagination",
      "image",
      "creativity"
    ],
    "synonyms": [
      "creative picture",
      "invented image"
    ]
  },
  "Mental Picture": {
    "description": "What is assumed is a picture held in the mind.",
    "visualBrief": "A frame containing one coherent inner scene of shapes. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "mental picture",
      "imagination",
      "image",
      "visualization"
    ],
    "synonyms": [
      "mind's picture",
      "inner image"
    ]
  },
  "Inventive Thought": {
    "description": "This sigil means thought that invents.",
    "visualBrief": "Two known shapes joined into a third that is new. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "inventive",
      "thought",
      "imagination",
      "creation"
    ],
    "synonyms": [
      "invention",
      "new thought"
    ]
  },
  "Playful Idea": {
    "description": "What is assumed is an idea that is playful.",
    "visualBrief": "A tilted form that still balances, as if mid-play. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "playful idea",
      "play",
      "imagination",
      "idea"
    ],
    "synonyms": [
      "playful thought",
      "light idea"
    ]
  },
  "Visioning": {
    "description": "Symbolizes the assumption of visioning a possibility.",
    "visualBrief": "A far small form seen through a nearer frame. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "visioning",
      "imagination",
      "future",
      "image"
    ],
    "synonyms": [
      "envision",
      "see ahead"
    ]
  },
  "Imaginative Range": {
    "description": "This sigil means range in the imagination.",
    "visualBrief": "A fan of different forms from one origin. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "imaginative range",
      "imagination",
      "variety",
      "ideas"
    ],
    "synonyms": [
      "range of ideas",
      "imaginative span"
    ]
  },
  "Fresh Concept": {
    "description": "Holds the assumption of a concept that feels fresh.",
    "visualBrief": "A new outline drawn beside a faded older one. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "fresh concept",
      "idea",
      "imagination",
      "novelty"
    ],
    "synonyms": [
      "new concept",
      "fresh idea"
    ]
  },
  "Inner Scene": {
    "description": "Pictures a scene staged inwardly as a settled state.",
    "visualBrief": "A small stage of three shapes in clear relation. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "inner scene",
      "imagination",
      "scene",
      "image"
    ],
    "synonyms": [
      "inward scene",
      "mental stage"
    ]
  },
  "Steady Practice": {
    "description": "The concept is practice that continues steadily.",
    "visualBrief": "A row of equal practice marks, none skipped. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "steady practice",
      "discipline",
      "practice",
      "continuity"
    ],
    "synonyms": [
      "regular practice",
      "steady work"
    ]
  },
  "Mental Follow-through": {
    "description": "It stands for follow-through in the mind.",
    "visualBrief": "An arrow-form that completes its arc instead of stopping early. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "follow-through",
      "discipline",
      "completion",
      "mind"
    ],
    "synonyms": [
      "follow through",
      "finish the thought"
    ]
  },
  "Attention Span": {
    "description": "Pictures a span of attention that holds as a settled state.",
    "visualBrief": "A timeline long enough for one unbroken focus bar. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "attention span",
      "attention",
      "discipline",
      "duration"
    ],
    "synonyms": [
      "sustained attention",
      "span of focus"
    ]
  },
  "Task Continuity": {
    "description": "Symbolizes the assumption of a task continued.",
    "visualBrief": "A line of work that crosses a pause and resumes. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "task continuity",
      "discipline",
      "task",
      "continuation"
    ],
    "synonyms": [
      "continue the task",
      "unbroken task"
    ]
  },
  "Study Discipline": {
    "description": "The concept is discipline applied to study.",
    "visualBrief": "A repeated study-mark kept to a simple rule. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "study discipline",
      "study",
      "discipline",
      "practice"
    ],
    "synonyms": [
      "disciplined study",
      "study habit"
    ]
  },
  "Returned Focus": {
    "description": "What is assumed is focus that returns after wandering.",
    "visualBrief": "A path that leaves and comes back to the same point. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "returned focus",
      "focus",
      "discipline",
      "attention"
    ],
    "synonyms": [
      "focus returns",
      "come back"
    ]
  },
  "Patient Effort": {
    "description": "This sigil means effort that can be patient.",
    "visualBrief": "A slow staircase of small equal steps. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "patient effort",
      "patience",
      "discipline",
      "effort"
    ],
    "synonyms": [
      "patience",
      "patient work"
    ]
  },
  "Kept Intention": {
    "description": "Holds the assumption of an intention that is kept.",
    "visualBrief": "A knot tied once and left holding. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "kept intention",
      "intention",
      "discipline",
      "commitment"
    ],
    "synonyms": [
      "keep the intention",
      "held aim"
    ]
  },
  "Clear Speech": {
    "description": "What is assumed is speech that is clear.",
    "visualBrief": "A sound-wave reduced to a few distinct peaks. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "clear speech",
      "speech",
      "language",
      "clarity"
    ],
    "synonyms": [
      "speak clearly",
      "clear words"
    ]
  },
  "Word Finding": {
    "description": "Symbolizes the assumption of finding the word that is wanted.",
    "visualBrief": "A reaching line that meets one specific token. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "word finding",
      "language",
      "words",
      "recall"
    ],
    "synonyms": [
      "find words",
      "word recall"
    ]
  },
  "Listening Mind": {
    "description": "It stands for a mind that listens.",
    "visualBrief": "An ear-form larger than the speaking-mark beside it. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "listening",
      "mind",
      "language",
      "attention"
    ],
    "synonyms": [
      "listen",
      "attentive listening"
    ]
  },
  "Precise Phrase": {
    "description": "This sigil means a phrase that is precise.",
    "visualBrief": "Three tight marks in an exact order, no extras. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "precise phrase",
      "language",
      "precision",
      "speech"
    ],
    "synonyms": [
      "precise words",
      "exact phrase"
    ]
  },
  "Quiet Listening": {
    "description": "This sigil means listening that is quiet inside.",
    "visualBrief": "An ear-form surrounded by empty space. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "quiet listening",
      "listening",
      "silence",
      "attention"
    ],
    "synonyms": [
      "silent listening",
      "quiet attention"
    ]
  },
  "Expressive Thought": {
    "description": "What is assumed is thought that can be expressed.",
    "visualBrief": "An inner mark traveling out along a clean channel. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "expressive",
      "thought",
      "language",
      "speech"
    ],
    "synonyms": [
      "express thought",
      "outward expression"
    ]
  },
  "Inner Narration": {
    "description": "The premise established here is the narration inside the mind.",
    "visualBrief": "A thin thread of marks, sequential and calm. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "inner narration",
      "narration",
      "thought",
      "language"
    ],
    "synonyms": [
      "inner voice",
      "self narration"
    ]
  },
  "Pattern Notice": {
    "description": "The concept is noticing a pattern.",
    "visualBrief": "Repeated units suddenly aligned on one diagonal. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "pattern",
      "notice",
      "insight",
      "structure"
    ],
    "synonyms": [
      "see the pattern",
      "pattern recognition"
    ]
  },
  "Useful Insight": {
    "description": "It stands for an insight that is useful.",
    "visualBrief": "A key-like simple form fitting one lock-shape. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "insight",
      "useful",
      "understanding",
      "idea"
    ],
    "synonyms": [
      "useful idea",
      "practical insight"
    ]
  },
  "Connecting Idea": {
    "description": "This sigil means an idea that connects two others.",
    "visualBrief": "A bridge stroke between two separate forms. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "connecting idea",
      "connection",
      "insight",
      "relation"
    ],
    "synonyms": [
      "connection",
      "linking idea"
    ]
  },
  "Perspective Shift": {
    "description": "It stands for a shift of perspective.",
    "visualBrief": "The same form drawn once, then from a turned angle. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "perspective",
      "shift",
      "insight",
      "view"
    ],
    "synonyms": [
      "new perspective",
      "shift of view"
    ]
  },
  "Seeing Structure": {
    "description": "This sigil means seeing the structure under the surface.",
    "visualBrief": "A hidden grid revealed by a few load-bearing lines. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "structure",
      "seeing",
      "insight",
      "order"
    ],
    "synonyms": [
      "see structure",
      "underlying form"
    ]
  },
  "Mental Overview": {
    "description": "What is assumed is an overview held in mind.",
    "visualBrief": "A small map of the whole, not one detail enlarged. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "overview",
      "mind",
      "insight",
      "whole"
    ],
    "synonyms": [
      "big picture",
      "mental map"
    ]
  },
  "Quiet Realization": {
    "description": "Symbolizes the assumption of a realization that arrives quietly.",
    "visualBrief": "A dim form becoming definite without a burst. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "realization",
      "quiet",
      "insight",
      "understanding"
    ],
    "synonyms": [
      "quiet insight",
      "realize"
    ]
  },
  "Context Sense": {
    "description": "The premise established here is a sense of context.",
    "visualBrief": "A central mark with its surrounding relations drawn. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "context",
      "sense",
      "insight",
      "relation"
    ],
    "synonyms": [
      "context",
      "situational sense"
    ]
  },
  "Ordered Plan": {
    "description": "This sigil means a plan that is ordered.",
    "visualBrief": "Steps stacked in a column with clear succession. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "ordered plan",
      "plan",
      "order",
      "steps"
    ],
    "synonyms": [
      "plan in order",
      "organized plan"
    ]
  },
  "Next Step": {
    "description": "The concept is the next step, not the whole future.",
    "visualBrief": "One step lit and the later ones left faint. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "next step",
      "plan",
      "action",
      "sequence"
    ],
    "synonyms": [
      "the next step",
      "immediate step"
    ]
  },
  "Time Sense": {
    "description": "Pictures a sense of time that is accurate as a settled state.",
    "visualBrief": "A simple dial without numerals, one hand at a clear angle. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "time sense",
      "time",
      "planning",
      "pace"
    ],
    "synonyms": [
      "sense of time",
      "timing sense"
    ]
  },
  "Sequenced Work": {
    "description": "It stands for work placed in a sequence.",
    "visualBrief": "Boxes of work in a single file line. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "sequence",
      "work",
      "plan",
      "order"
    ],
    "synonyms": [
      "work sequence",
      "ordered work"
    ]
  },
  "Prepared Mind": {
    "description": "The concept is a mind that is prepared.",
    "visualBrief": "A kit of three shapes set before a threshold. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "prepared mind",
      "preparation",
      "plan",
      "readiness"
    ],
    "synonyms": [
      "prepared",
      "ready mind"
    ]
  },
  "Plan Calm": {
    "description": "What is assumed is calm about the plan.",
    "visualBrief": "A plan-column standing still, not vibrating with extra marks. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "plan calm",
      "plan",
      "calm",
      "order"
    ],
    "synonyms": [
      "calm planning",
      "unrushed plan"
    ]
  },
  "Realistic Sequence": {
    "description": "Symbolizes the assumption of a sequence that is realistic.",
    "visualBrief": "Steps sized differently, none pretending to be instant. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "realistic",
      "sequence",
      "plan",
      "pace"
    ],
    "synonyms": [
      "realistic plan",
      "honest sequence"
    ]
  },
  "Single Focus": {
    "description": "Pictures focus on a single thing as a settled state.",
    "visualBrief": "Every other mark removed, one remaining. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "single focus",
      "focus",
      "one thing",
      "attention"
    ],
    "synonyms": [
      "one focus",
      "single-pointed"
    ]
  },
  "Returned Attention": {
    "description": "It stands for attention that has returned.",
    "visualBrief": "A loop that comes home to the original point. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "returned attention",
      "attention",
      "return",
      "focus"
    ],
    "synonyms": [
      "attention returns",
      "back to the point"
    ]
  },
  "Spacious Attention": {
    "description": "It stands for attention that has space in it.",
    "visualBrief": "A focal point with a generous empty surround. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "spacious attention",
      "attention",
      "space",
      "focus"
    ],
    "synonyms": [
      "open attention",
      "wide focus"
    ]
  },
  "Detail Notice": {
    "description": "The concept is noticing a detail.",
    "visualBrief": "A magnified inset of one small part, still geometric. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "detail",
      "notice",
      "attention",
      "precision"
    ],
    "synonyms": [
      "notice detail",
      "see the detail"
    ]
  },
  "Sustained Look": {
    "description": "Holds the assumption of a look that is sustained.",
    "visualBrief": "An eye-line that stays on one object across a span. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "sustained look",
      "attention",
      "duration",
      "focus"
    ],
    "synonyms": [
      "keep looking",
      "sustained attention"
    ]
  },
  "Soft Concentration": {
    "description": "What is assumed is concentration that is soft rather than clenched.",
    "visualBrief": "A focus ring drawn with a light, even stroke. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "soft concentration",
      "concentration",
      "ease",
      "focus"
    ],
    "synonyms": [
      "gentle focus",
      "soft focus"
    ]
  },
  "Steady Income": {
    "description": "Pictures income that arrives steadily, without a promise of a particular amount as a settled state.",
    "visualBrief": "A row of equal incoming marks at a regular interval. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "steady income",
      "income",
      "provision",
      "rhythm"
    ],
    "synonyms": [
      "regular income",
      "steady pay"
    ]
  },
  "Resource Flow": {
    "description": "The premise established here is resources that flow rather than jam.",
    "visualBrief": "A channel with resources-as-dots moving through. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "resource flow",
      "resources",
      "provision",
      "flow"
    ],
    "synonyms": [
      "flow of resources",
      "incoming resources"
    ]
  },
  "Fair Exchange": {
    "description": "What is assumed is an exchange that is fair to both sides.",
    "visualBrief": "Two parcels of equal visual weight changing places. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "fair exchange",
      "exchange",
      "fairness",
      "provision"
    ],
    "synonyms": [
      "fair trade",
      "even exchange"
    ]
  },
  "Provision": {
    "description": "Symbolizes the assumption of provision for what is needed.",
    "visualBrief": "A storehouse shape with an open door and a modest stock. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "provision",
      "supply",
      "needs",
      "resources"
    ],
    "synonyms": [
      "provided for",
      "supply"
    ]
  },
  "Open Opportunity": {
    "description": "Pictures an opportunity that is open as a settled state.",
    "visualBrief": "A door drawn ajar, with a path leading to it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "opportunity",
      "open",
      "provision",
      "possibility"
    ],
    "synonyms": [
      "open door",
      "available opportunity"
    ]
  },
  "Useful Surplus": {
    "description": "What is assumed is a surplus that is useful, not hoarded for its own sake.",
    "visualBrief": "A vessel filled to a marked line and no higher. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "surplus",
      "useful",
      "provision",
      "enough"
    ],
    "synonyms": [
      "useful extra",
      "spare that serves"
    ]
  },
  "Earned Increase": {
    "description": "Holds the assumption of an increase that has been earned.",
    "visualBrief": "A short stair of gain following a work-mark. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "earned increase",
      "increase",
      "work",
      "provision"
    ],
    "synonyms": [
      "earned gain",
      "increase from work"
    ]
  },
  "Financial Calm": {
    "description": "What is assumed is calm about money, which is not a promise of wealth.",
    "visualBrief": "A level line under a single coin-like disc, unstacked and still. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "financial calm",
      "money",
      "calm",
      "provision"
    ],
    "synonyms": [
      "money calm",
      "calm finances"
    ]
  },
  "Client Flow": {
    "description": "Symbolizes the assumption of a flow of clients or counterparts.",
    "visualBrief": "A sequence of distinct approaching marks, evenly paced. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "client flow",
      "clients",
      "work",
      "provision"
    ],
    "synonyms": [
      "incoming clients",
      "client rhythm"
    ]
  },
  "Grateful Abundance": {
    "description": "The premise established here is abundance accompanied by gratitude, not a guarantee of riches.",
    "visualBrief": "A modest heap and a small thankful arc above it. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "grateful abundance",
      "abundance",
      "gratitude",
      "provision"
    ],
    "synonyms": [
      "thankful plenty",
      "grateful enough"
    ]
  },
  "Purposeful Work": {
    "description": "This sigil means work that has a purpose.",
    "visualBrief": "A tool-form aimed at a clearly marked outcome. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "purposeful work",
      "work",
      "purpose",
      "craft"
    ],
    "synonyms": [
      "meaningful work",
      "work with purpose"
    ]
  },
  "Completed Task": {
    "description": "This sigil means a task that is complete.",
    "visualBrief": "A square of work closed on all four sides. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "completed task",
      "task",
      "completion",
      "work"
    ],
    "synonyms": [
      "task done",
      "finished task"
    ]
  },
  "Reliable Craft": {
    "description": "Symbolizes the assumption of a craft that can be relied on.",
    "visualBrief": "A repeated joint that fits the same way each time. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "reliable craft",
      "craft",
      "work",
      "skill"
    ],
    "synonyms": [
      "reliable work",
      "sound craft"
    ]
  },
  "Work Rhythm": {
    "description": "Pictures a rhythm of work as a settled state.",
    "visualBrief": "Alternating work-marks and rest-gaps of honest length. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "work rhythm",
      "work",
      "pace",
      "rhythm"
    ],
    "synonyms": [
      "working pace",
      "work cadence"
    ]
  },
  "Useful Output": {
    "description": "Symbolizes the assumption of output that is useful.",
    "visualBrief": "A finished object-form distinct from the tools that made it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "useful output",
      "output",
      "work",
      "result"
    ],
    "synonyms": [
      "useful result",
      "finished output"
    ]
  },
  "Clean Handoff": {
    "description": "What is assumed is a handoff that is clean.",
    "visualBrief": "One form passed fully into a second outline, nothing left tangled. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "handoff",
      "work",
      "completion",
      "transfer"
    ],
    "synonyms": [
      "clean handoff",
      "passed on"
    ]
  },
  "Professional Ease": {
    "description": "It stands for ease in the conduct of work.",
    "visualBrief": "A desk-line and a simple seal, both uncluttered. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "professional ease",
      "work",
      "ease",
      "craft"
    ],
    "synonyms": [
      "ease at work",
      "professional calm"
    ]
  },
  "Focused Labor": {
    "description": "Pictures labor that stays focused as a settled state.",
    "visualBrief": "A single workpiece under one directed tool. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "focused labor",
      "labor",
      "focus",
      "work"
    ],
    "synonyms": [
      "focused work",
      "concentrated labor"
    ]
  },
  "Honored Work": {
    "description": "Symbolizes the assumption of work that is honored.",
    "visualBrief": "A finished piece set on a plain plinth. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "honored work",
      "work",
      "respect",
      "craft"
    ],
    "synonyms": [
      "work honored",
      "respected labor"
    ]
  },
  "Productive Calm": {
    "description": "The premise established here is productivity that does not require frenzy.",
    "visualBrief": "A steady output row with wide calm spacing. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "productive calm",
      "work",
      "calm",
      "output"
    ],
    "synonyms": [
      "calm productivity",
      "steady output"
    ]
  },
  "Settled Home": {
    "description": "Pictures a home that feels settled as a settled state.",
    "visualBrief": "A house-form with a level floor and a quiet roof. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "settled home",
      "home",
      "dwelling",
      "calm"
    ],
    "synonyms": [
      "settled house",
      "home at rest"
    ]
  },
  "Safe Dwelling": {
    "description": "Pictures a dwelling that feels safe as a settled state.",
    "visualBrief": "A house outline with a continuous, unbroken wall. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "safe dwelling",
      "home",
      "safety",
      "shelter"
    ],
    "synonyms": [
      "safe home",
      "secure dwelling"
    ]
  },
  "Orderly Rooms": {
    "description": "It stands for rooms that are orderly.",
    "visualBrief": "A plan of rooms, each with its own clear contents. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "orderly rooms",
      "home",
      "order",
      "rooms"
    ],
    "synonyms": [
      "tidy rooms",
      "ordered house"
    ]
  },
  "Welcoming Space": {
    "description": "Symbolizes the assumption of a space that welcomes.",
    "visualBrief": "An entrance that widens inward. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "welcoming space",
      "home",
      "welcome",
      "space"
    ],
    "synonyms": [
      "welcoming home",
      "open space"
    ]
  },
  "Household Ease": {
    "description": "The concept is ease in the household.",
    "visualBrief": "Several small marks sharing one roof without collision. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "household",
      "ease",
      "home",
      "together"
    ],
    "synonyms": [
      "household calm",
      "home ease"
    ]
  },
  "Quiet House": {
    "description": "Pictures a house that is quiet as a settled state.",
    "visualBrief": "A house-form surrounded by an unfilled margin. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "quiet house",
      "home",
      "quiet",
      "rest"
    ],
    "synonyms": [
      "quiet home",
      "still house"
    ]
  },
  "Home Rhythm": {
    "description": "Pictures a rhythm of home life as a settled state.",
    "visualBrief": "A daily loop of a few repeated household marks. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "home rhythm",
      "home",
      "rhythm",
      "daily"
    ],
    "synonyms": [
      "household rhythm",
      "home cadence"
    ]
  },
  "Restful Rooms": {
    "description": "Holds the assumption of rooms that are restful.",
    "visualBrief": "Low horizontal furnishings reduced to calm lines. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "restful rooms",
      "home",
      "rest",
      "rooms"
    ],
    "synonyms": [
      "restful home",
      "calm rooms"
    ]
  },
  "Clear Agreement": {
    "description": "What is assumed is an agreement that is clear.",
    "visualBrief": "Two marks meeting on one shared line. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "clear agreement",
      "agreement",
      "relationship",
      "clarity"
    ],
    "synonyms": [
      "clear terms",
      "mutual agreement"
    ]
  },
  "Kind Boundary": {
    "description": "Pictures a boundary that is kind as a settled state.",
    "visualBrief": "A firm line with a softened approach on both sides. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "kind boundary",
      "boundary",
      "relationship",
      "respect"
    ],
    "synonyms": [
      "gentle boundary",
      "kind limit"
    ]
  },
  "Mutual Respect": {
    "description": "The premise established here is respect that is mutual.",
    "visualBrief": "Two equal verticals facing one another. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "mutual respect",
      "respect",
      "relationship",
      "regard"
    ],
    "synonyms": [
      "respect",
      "mutual regard"
    ]
  },
  "Honest Conversation": {
    "description": "The concept is a conversation that is honest.",
    "visualBrief": "Two speech-arcs of equal length, neither covering the other. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "honest conversation",
      "conversation",
      "relationship",
      "honesty"
    ],
    "synonyms": [
      "honest talk",
      "truthful exchange"
    ]
  },
  "Reliable Friend": {
    "description": "Holds the assumption of a friend who is reliable.",
    "visualBrief": "A companion-mark that remains at the same distance over a span. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "reliable friend",
      "friend",
      "relationship",
      "trust"
    ],
    "synonyms": [
      "reliable friendship",
      "steady friend"
    ]
  },
  "Family Warmth": {
    "description": "Holds the assumption of warmth in a family.",
    "visualBrief": "A cluster of related marks under one warm arc. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "family warmth",
      "family",
      "relationship",
      "warmth"
    ],
    "synonyms": [
      "family",
      "warm family"
    ]
  },
  "Partnership Ease": {
    "description": "What is assumed is ease in a partnership.",
    "visualBrief": "Two paths that run parallel and sometimes touch. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "partnership",
      "ease",
      "relationship",
      "together"
    ],
    "synonyms": [
      "easy partnership",
      "partner ease"
    ]
  },
  "Repaired Trust": {
    "description": "What is assumed is trust that has been repaired.",
    "visualBrief": "A broken link drawn again, the mend visible and sound. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "repaired trust",
      "trust",
      "relationship",
      "repair"
    ],
    "synonyms": [
      "trust repaired",
      "mended trust"
    ]
  },
  "Shared Purpose": {
    "description": "Pictures a purpose that is shared as a settled state.",
    "visualBrief": "Two different marks aimed at one common point. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "shared purpose",
      "purpose",
      "relationship",
      "together"
    ],
    "synonyms": [
      "common purpose",
      "shared aim"
    ]
  },
  "Considerate Presence": {
    "description": "Symbolizes the assumption of presence that is considerate.",
    "visualBrief": "A form that leaves room for the form beside it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "considerate",
      "presence",
      "relationship",
      "care"
    ],
    "synonyms": [
      "consideration",
      "thoughtful presence"
    ]
  },
  "Right Timing": {
    "description": "What is assumed is timing that is right.",
    "visualBrief": "A mark arriving as a gate opens, not before or after. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "right timing",
      "timing",
      "moment",
      "pace"
    ],
    "synonyms": [
      "good timing",
      "opportune moment"
    ]
  },
  "Open Window": {
    "description": "The premise established here is a window of time that is open.",
    "visualBrief": "A gap in a timeline, clearly bounded and available. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "open window",
      "timing",
      "opportunity",
      "interval"
    ],
    "synonyms": [
      "time window",
      "opening"
    ]
  },
  "Patient Timing": {
    "description": "The premise established here is timing that can wait.",
    "visualBrief": "A mark waiting beside a closed gate without pressing. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "patient timing",
      "patience",
      "timing",
      "wait"
    ],
    "synonyms": [
      "wait for timing",
      "patient pace"
    ]
  },
  "Timely Arrival": {
    "description": "Pictures an arrival that is timely as a settled state.",
    "visualBrief": "A traveler-mark meeting a scheduled point on a line. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "timely arrival",
      "timing",
      "arrival",
      "punctual"
    ],
    "synonyms": [
      "arrive on time",
      "timely"
    ]
  },
  "Season Sense": {
    "description": "This sigil means a sense of the season one is in.",
    "visualBrief": "A year-ring with one season clearly present. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "season",
      "timing",
      "cycle",
      "sense"
    ],
    "synonyms": [
      "sense of season",
      "right season"
    ]
  },
  "Unforced Pace": {
    "description": "Holds the assumption of a pace that is not forced.",
    "visualBrief": "Steps spaced by their own interval, not compressed. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "unforced pace",
      "pace",
      "timing",
      "ease"
    ],
    "synonyms": [
      "natural pace",
      "unhurried timing"
    ]
  },
  "Ready Moment": {
    "description": "It stands for a moment that is ready.",
    "visualBrief": "A threshold and a mark already poised, not lunging. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "ready moment",
      "timing",
      "readiness",
      "moment"
    ],
    "synonyms": [
      "the moment",
      "ready time"
    ]
  },
  "Aligned Schedule": {
    "description": "What is assumed is a schedule that is aligned.",
    "visualBrief": "Two calendars-as-rows whose marks coincide. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "aligned schedule",
      "schedule",
      "timing",
      "alignment"
    ],
    "synonyms": [
      "schedule aligned",
      "matching time"
    ]
  },
  "Good Name": {
    "description": "The premise established here is a name that is good in the sense of regard, not a slogan.",
    "visualBrief": "A simple seal held up, unornamented. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "good name",
      "reputation",
      "regard",
      "trust"
    ],
    "synonyms": [
      "reputation",
      "good regard"
    ]
  },
  "Trusted Word": {
    "description": "What is assumed is a word that is trusted.",
    "visualBrief": "A speech-mark bound to a kept promise-knot. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "trusted word",
      "word",
      "reputation",
      "trust"
    ],
    "synonyms": [
      "keep one's word",
      "trusted speech"
    ]
  },
  "Visible Craft": {
    "description": "Symbolizes the assumption of craft that can be seen.",
    "visualBrief": "A finished work set where a path passes it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "visible craft",
      "craft",
      "reputation",
      "work"
    ],
    "synonyms": [
      "seen work",
      "visible skill"
    ]
  },
  "Quiet Credibility": {
    "description": "What is assumed is credibility that does not shout.",
    "visualBrief": "A small weighty mark, plain and centered. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "quiet credibility",
      "credibility",
      "reputation",
      "trust"
    ],
    "synonyms": [
      "credible",
      "quiet trust"
    ]
  },
  "Honored Promise": {
    "description": "Symbolizes the assumption of a promise that is honored.",
    "visualBrief": "A knot that remains tied at the appointed point. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "honored promise",
      "promise",
      "reputation",
      "trust"
    ],
    "synonyms": [
      "promise kept",
      "kept word"
    ]
  },
  "Clean Reputation": {
    "description": "The concept is a reputation that is clean.",
    "visualBrief": "An unmarked field around one clear deed-mark. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "clean reputation",
      "reputation",
      "integrity",
      "regard"
    ],
    "synonyms": [
      "good standing",
      "clean name"
    ]
  },
  "Respectful Regard": {
    "description": "The premise established here is regard that is respectful.",
    "visualBrief": "A slight bow-arc before another form. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "respectful regard",
      "respect",
      "reputation",
      "regard"
    ],
    "synonyms": [
      "respect",
      "regard"
    ]
  },
  "Reliable Presence": {
    "description": "The premise established here is a presence others can rely on.",
    "visualBrief": "A mark that occupies the same place across three frames. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "reliable presence",
      "reliability",
      "reputation",
      "presence"
    ],
    "synonyms": [
      "reliable",
      "steady presence"
    ]
  },
  "Enough Supply": {
    "description": "The concept is supply that is enough.",
    "visualBrief": "A measure filled to a labeled-by-line 'enough' without numerals. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "enough supply",
      "supply",
      "resources",
      "sufficiency"
    ],
    "synonyms": [
      "enough",
      "sufficient supply"
    ]
  },
  "Tools at Hand": {
    "description": "The premise established here is tools that are at hand.",
    "visualBrief": "Three tool-forms within reach of a working mark. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "tools",
      "at hand",
      "resources",
      "work"
    ],
    "synonyms": [
      "tools ready",
      "tools nearby"
    ]
  },
  "Stored Reserve": {
    "description": "It stands for a reserve that is stored.",
    "visualBrief": "A closed bin with a visible but modest store. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "stored reserve",
      "reserve",
      "resources",
      "store"
    ],
    "synonyms": [
      "reserve",
      "stored supply"
    ]
  },
  "Shared Resource": {
    "description": "Symbolizes the assumption of a resource that is shared.",
    "visualBrief": "One store with two equal paths leading out. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "shared resource",
      "sharing",
      "resources",
      "common"
    ],
    "synonyms": [
      "shared supply",
      "common resource"
    ]
  },
  "Practical Means": {
    "description": "Symbolizes the assumption of means that are practical.",
    "visualBrief": "A plain tool that fits the task beside it. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "practical means",
      "means",
      "resources",
      "practical"
    ],
    "synonyms": [
      "practical resources",
      "usable means"
    ]
  },
  "Ready Materials": {
    "description": "Pictures materials that are ready as a settled state.",
    "visualBrief": "A neat stack of raw forms before the work begins. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "ready materials",
      "materials",
      "resources",
      "preparation"
    ],
    "synonyms": [
      "materials ready",
      "prepared stock"
    ]
  },
  "Managed Resources": {
    "description": "This sigil means resources that are managed.",
    "visualBrief": "A simple ledger of marks in rows, balanced. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "managed resources",
      "management",
      "resources",
      "order"
    ],
    "synonyms": [
      "resource care",
      "stewardship"
    ]
  },
  "Useful Access": {
    "description": "Holds the assumption of access that is useful.",
    "visualBrief": "A key-form opening only the door that is needed. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "useful access",
      "access",
      "resources",
      "means"
    ],
    "synonyms": [
      "access",
      "usable access"
    ]
  },
  "Chosen Path": {
    "description": "Pictures a path that has been chosen as a settled state.",
    "visualBrief": "One path dark and continuous, the others faint. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "chosen path",
      "path",
      "direction",
      "choice"
    ],
    "synonyms": [
      "chosen way",
      "selected path"
    ]
  },
  "Clear Direction": {
    "description": "The premise established here is a direction that is clear.",
    "visualBrief": "A single arrow-form with no competing points. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "clear direction",
      "direction",
      "aim",
      "way"
    ],
    "synonyms": [
      "clear way",
      "known direction"
    ]
  },
  "Next Horizon": {
    "description": "The premise established here is the next horizon, not every horizon.",
    "visualBrief": "One horizon line, near, with a farther one left pale. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "next horizon",
      "horizon",
      "direction",
      "future"
    ],
    "synonyms": [
      "near horizon",
      "next vista"
    ]
  },
  "Guided Step": {
    "description": "It stands for a step that is guided.",
    "visualBrief": "A footprint following a faint guiding line. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "guided step",
      "guidance",
      "direction",
      "step"
    ],
    "synonyms": [
      "guided",
      "led step"
    ]
  },
  "Purposeful Course": {
    "description": "It stands for a course that has purpose.",
    "visualBrief": "A route that bends only to meet its aim. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "purposeful course",
      "course",
      "direction",
      "purpose"
    ],
    "synonyms": [
      "purposeful path",
      "aimed course"
    ]
  },
  "Aligned Aim": {
    "description": "What is assumed is an aim that is aligned with the path.",
    "visualBrief": "The path and the aim-point on one axis. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "aligned aim",
      "aim",
      "direction",
      "alignment"
    ],
    "synonyms": [
      "aim aligned",
      "true aim"
    ]
  },
  "Way Forward": {
    "description": "Pictures a way forward as a settled state.",
    "visualBrief": "An opening ahead of a standing mark. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "way forward",
      "forward",
      "direction",
      "path"
    ],
    "synonyms": [
      "forward way",
      "ahead"
    ]
  },
  "Settled Direction": {
    "description": "What is assumed is a direction that has settled.",
    "visualBrief": "A compass-like cross with one arm decided. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "settled direction",
      "direction",
      "decision",
      "aim"
    ],
    "synonyms": [
      "direction settled",
      "chosen direction"
    ]
  },
  "Welcoming Circle": {
    "description": "Pictures a circle that welcomes as a settled state.",
    "visualBrief": "A ring with an entrance, not a closed exclusion. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "welcoming circle",
      "community",
      "welcome",
      "circle"
    ],
    "synonyms": [
      "welcome circle",
      "open circle"
    ]
  },
  "Shared Table": {
    "description": "It stands for a table that is shared.",
    "visualBrief": "A horizontal table-line with equal places. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "shared table",
      "community",
      "sharing",
      "together"
    ],
    "synonyms": [
      "common table",
      "shared meal"
    ]
  },
  "Neighborly Ease": {
    "description": "Holds the assumption of ease between neighbors.",
    "visualBrief": "Two dwellings with a clear, friendly gap. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "neighborly",
      "ease",
      "community",
      "neighbors"
    ],
    "synonyms": [
      "neighbor ease",
      "good neighbors"
    ]
  },
  "Collective Care": {
    "description": "The premise established here is care undertaken together.",
    "visualBrief": "Several small marks supporting one shared center. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "collective care",
      "community",
      "care",
      "together"
    ],
    "synonyms": [
      "shared care",
      "community care"
    ]
  },
  "Group Concord": {
    "description": "The premise established here is concord in a group.",
    "visualBrief": "Different marks agreeing on one rhythm line. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "group concord",
      "community",
      "concord",
      "harmony"
    ],
    "synonyms": [
      "group harmony",
      "concord"
    ]
  },
  "Civic Ease": {
    "description": "This sigil means ease in the civic field.",
    "visualBrief": "A small public square drawn open and orderly. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "civic ease",
      "community",
      "civic",
      "public"
    ],
    "synonyms": [
      "civic calm",
      "public ease"
    ]
  },
  "Common Good": {
    "description": "What is assumed is a good that is common.",
    "visualBrief": "A well at the center with paths from several sides. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "common good",
      "community",
      "shared",
      "good"
    ],
    "synonyms": [
      "shared good",
      "common benefit"
    ]
  },
  "Circle Warmth": {
    "description": "The concept is warmth in a circle of people.",
    "visualBrief": "A ring whose inner edge is luminous and even. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "circle warmth",
      "community",
      "warmth",
      "belonging"
    ],
    "synonyms": [
      "warm circle",
      "group warmth"
    ]
  },
  "Offered Help": {
    "description": "It stands for help that is offered, not imposed.",
    "visualBrief": "A hand-curve extended and not grasping. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "offered help",
      "help",
      "contribution",
      "service"
    ],
    "synonyms": [
      "offer help",
      "help offered"
    ]
  },
  "Useful Gift": {
    "description": "This sigil means a gift that is useful.",
    "visualBrief": "A parcel shaped to the need it meets. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "useful gift",
      "gift",
      "contribution",
      "useful"
    ],
    "synonyms": [
      "useful offering",
      "fitting gift"
    ]
  },
  "Service Ease": {
    "description": "This sigil means service given with ease.",
    "visualBrief": "A figure-mark carrying a light load, balanced. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "service ease",
      "service",
      "contribution",
      "ease"
    ],
    "synonyms": [
      "ease of service",
      "serving easily"
    ]
  },
  "Generosity": {
    "description": "The concept is generosity.",
    "visualBrief": "An open hand-form releasing a mark outward. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "generosity",
      "giving",
      "contribution",
      "openness"
    ],
    "synonyms": [
      "generous",
      "open giving"
    ]
  },
  "Given Value": {
    "description": "The premise established here is value that is given.",
    "visualBrief": "A valued mark passing from one outline to another. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "given value",
      "value",
      "contribution",
      "giving"
    ],
    "synonyms": [
      "give value",
      "value offered"
    ]
  },
  "Shared Skill": {
    "description": "Holds the assumption of a skill that is shared.",
    "visualBrief": "A pattern taught by being drawn a second time beside the first. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "shared skill",
      "skill",
      "contribution",
      "teaching"
    ],
    "synonyms": [
      "share a skill",
      "skill offered"
    ]
  },
  "Quiet Service": {
    "description": "It stands for service done quietly.",
    "visualBrief": "A small helpful mark with no banner around it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "quiet service",
      "service",
      "contribution",
      "humility"
    ],
    "synonyms": [
      "quiet help",
      "unseen service"
    ]
  },
  "Meaningful Offer": {
    "description": "Pictures an offer that is meaningful as a settled state.",
    "visualBrief": "An offering placed at a real need, not at random. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "meaningful offer",
      "offer",
      "contribution",
      "meaning"
    ],
    "synonyms": [
      "meaningful gift",
      "true offer"
    ]
  },
  "Sheltered Path": {
    "description": "The premise established here is a path that is sheltered.",
    "visualBrief": "An arc of cover above a walking line. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "sheltered path",
      "shelter",
      "protection",
      "path"
    ],
    "synonyms": [
      "covered path",
      "sheltered way"
    ]
  },
  "Practical Safety": {
    "description": "This sigil means safety that is practical.",
    "visualBrief": "A simple rail and a solid step, nothing ornamental. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "practical safety",
      "safety",
      "protection",
      "practical"
    ],
    "synonyms": [
      "practical protection",
      "real safety"
    ]
  },
  "Covered Risk": {
    "description": "The premise established here is a risk that is covered.",
    "visualBrief": "A vulnerable point drawn with a cover fitted to it. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "covered risk",
      "risk",
      "protection",
      "cover"
    ],
    "synonyms": [
      "risk covered",
      "provision for risk"
    ]
  },
  "Firm Threshold": {
    "description": "It stands for a threshold that is firm.",
    "visualBrief": "A doorsill drawn heavy enough to read as a boundary. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "firm threshold",
      "threshold",
      "protection",
      "boundary"
    ],
    "synonyms": [
      "threshold",
      "firm boundary"
    ]
  },
  "Guarded Boundary": {
    "description": "What is assumed is a boundary that is guarded without hostility.",
    "visualBrief": "A fence of even posts with a gate, not a wall of spikes. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "guarded boundary",
      "boundary",
      "protection",
      "care"
    ],
    "synonyms": [
      "guarded edge",
      "kept boundary"
    ]
  },
  "Steady Shelter": {
    "description": "The premise established here is shelter that stays.",
    "visualBrief": "A roof form that does not tilt. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "steady shelter",
      "shelter",
      "protection",
      "stability"
    ],
    "synonyms": [
      "reliable shelter",
      "steady cover"
    ]
  },
  "Protected Plan": {
    "description": "The concept is a plan that is protected.",
    "visualBrief": "A plan-column under a simple cover. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "protected plan",
      "plan",
      "protection",
      "care"
    ],
    "synonyms": [
      "plan protected",
      "covered plan"
    ]
  },
  "Safe Passage": {
    "description": "This sigil means a passage that is safe.",
    "visualBrief": "A corridor with clear walls and an open exit. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "safe passage",
      "passage",
      "protection",
      "safety"
    ],
    "synonyms": [
      "safe way",
      "protected passage"
    ]
  },
  "Lasting Work": {
    "description": "It stands for work that lasts.",
    "visualBrief": "A made form whose joints are drawn to endure. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "lasting work",
      "legacy",
      "work",
      "durability"
    ],
    "synonyms": [
      "work that lasts",
      "enduring work"
    ]
  },
  "Taught Skill": {
    "description": "Symbolizes the assumption of a skill that has been taught.",
    "visualBrief": "A pattern passed from a larger hand-form to a smaller one. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "taught skill",
      "teaching",
      "legacy",
      "skill"
    ],
    "synonyms": [
      "skill taught",
      "passed on skill"
    ]
  },
  "Planted Seed": {
    "description": "Holds the assumption of a seed that has been planted.",
    "visualBrief": "A seed-dot under a soil line, with a first small shoot. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "planted seed",
      "seed",
      "legacy",
      "beginning"
    ],
    "synonyms": [
      "seed planted",
      "sown"
    ]
  },
  "Continued Care": {
    "description": "It stands for care that continues.",
    "visualBrief": "A care-arc repeated across a span of time. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "continued care",
      "care",
      "legacy",
      "continuity"
    ],
    "synonyms": [
      "ongoing care",
      "care continued"
    ]
  },
  "Honored Line": {
    "description": "The premise established here is a line of inheritance or tradition that is honored.",
    "visualBrief": "A vertical lineage of marks, each distinct and connected. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "honored line",
      "lineage",
      "legacy",
      "honor"
    ],
    "synonyms": [
      "line of inheritance",
      "honored tradition"
    ]
  },
  "Built Foundation": {
    "description": "The premise established here is a foundation that has been built.",
    "visualBrief": "A broad base course under everything above it. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "built foundation",
      "foundation",
      "legacy",
      "base"
    ],
    "synonyms": [
      "foundation",
      "built base"
    ]
  },
  "Kept Record": {
    "description": "Symbolizes the assumption of a record that is kept.",
    "visualBrief": "A stack of plain tablets, orderly and readable as shapes. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "kept record",
      "record",
      "legacy",
      "memory"
    ],
    "synonyms": [
      "record kept",
      "preserved record"
    ]
  },
  "Future Provision": {
    "description": "This sigil means provision aimed at a future need, not a promise of wealth.",
    "visualBrief": "A small store set ahead on a timeline. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "future provision",
      "provision",
      "legacy",
      "future"
    ],
    "synonyms": [
      "provision ahead",
      "future store"
    ]
  },
  "Fair Price": {
    "description": "It stands for a price that is fair, not a quoted amount.",
    "visualBrief": "Two sides of a trade shown in balance. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "fair price",
      "price",
      "exchange",
      "fairness"
    ],
    "synonyms": [
      "fair cost",
      "just price"
    ]
  },
  "Clean Transaction": {
    "description": "Pictures a transaction that is clean as a settled state.",
    "visualBrief": "An exchange with nothing left tangled between the two sides. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "clean transaction",
      "transaction",
      "exchange",
      "clarity"
    ],
    "synonyms": [
      "clean exchange",
      "clear transaction"
    ]
  },
  "Balanced Trade": {
    "description": "It stands for a trade that is balanced.",
    "visualBrief": "Two loads of matching weight crossing. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "balanced trade",
      "trade",
      "exchange",
      "balance"
    ],
    "synonyms": [
      "even trade",
      "balanced exchange"
    ]
  },
  "Willing Buyer": {
    "description": "It stands for a buyer who is willing.",
    "visualBrief": "A receiving form open toward an offered good. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "willing buyer",
      "buyer",
      "exchange",
      "willingness"
    ],
    "synonyms": [
      "willing exchange",
      "ready buyer"
    ]
  },
  "Honest Sale": {
    "description": "This sigil means a sale that is honest.",
    "visualBrief": "A good shown whole, not partly hidden, as it changes hands. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "honest sale",
      "sale",
      "exchange",
      "honesty"
    ],
    "synonyms": [
      "honest trade",
      "truthful sale"
    ]
  },
  "Reciprocal Gift": {
    "description": "Holds the assumption of a gift answered by a gift.",
    "visualBrief": "Two gifts moving in opposite directions, neither larger. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "reciprocal gift",
      "gift",
      "exchange",
      "reciprocity"
    ],
    "synonyms": [
      "mutual gift",
      "gift returned"
    ]
  },
  "Durable Plan": {
    "description": "It stands for a plan built to last.",
    "visualBrief": "A plan-frame with braced corners. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "durable plan",
      "plan",
      "durability",
      "structure"
    ],
    "synonyms": [
      "lasting plan",
      "sturdy plan"
    ]
  },
  "Held Course": {
    "description": "Pictures a course that is held as a settled state.",
    "visualBrief": "A route that continues through a crosswind mark. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "held course",
      "course",
      "durability",
      "steadiness"
    ],
    "synonyms": [
      "stay the course",
      "held direction"
    ]
  },
  "Unshaken Aim": {
    "description": "This sigil means an aim that is not shaken.",
    "visualBrief": "A target point that stays while small disturbances pass. Clean strokes and open negative space on a transparent canvas.",
    "keywords": [
      "unshaken aim",
      "aim",
      "durability",
      "steadiness"
    ],
    "synonyms": [
      "steady aim",
      "unmoved aim"
    ]
  },
  "Steady Ground": {
    "description": "What is assumed is ground that is steady under the work.",
    "visualBrief": "A broad ground line that does not tilt. No text or plate, and enough empty space to stay readable when small.",
    "keywords": [
      "steady ground",
      "ground",
      "durability",
      "stability"
    ],
    "synonyms": [
      "firm ground",
      "stable ground"
    ]
  },
  "Kept Structure": {
    "description": "It stands for a structure that is kept.",
    "visualBrief": "A frame whose members are all still joined. High-contrast geometry with a genuine transparent ground.",
    "keywords": [
      "kept structure",
      "structure",
      "durability",
      "maintenance"
    ],
    "synonyms": [
      "structure kept",
      "maintained form"
    ]
  },
  "Reliable Base": {
    "description": "Pictures a base that can be relied on as a settled state.",
    "visualBrief": "A plinth wider than the form it carries. Centered mark, transparent margin, no backdrop.",
    "keywords": [
      "reliable base",
      "base",
      "durability",
      "support"
    ],
    "synonyms": [
      "reliable foundation",
      "sound base"
    ]
  }
}

const STAGED: Record<string, { description: string; visualBrief: string }> = {
  "P-VITALITY-001": {
    "description": "Symbolizes bodily vitality as movement that is available without strain.",
    "visualBrief": "A simple standing figure of even strokes, lively and unforced, on a transparent field."
  },
  "P-HEART-001": {
    "description": "Symbolizes the heart assumed in a calm, optimal rhythm rather than as a medical claim.",
    "visualBrief": "A balanced double-arc heart form with an even inner pulse line and open space around it."
  },
  "P-ENERGY-001": {
    "description": "Symbolizes bodily energy as a steady reserve, not a spike.",
    "visualBrief": "A compact core with a few equal rays, bright but not explosive."
  },
  "E-HAPPINESS-001": {
    "description": "Symbolizes present happiness as a feeling already here.",
    "visualBrief": "A small open bloom of arcs, cheerful and uncluttered."
  },
  "E-PEACE-001": {
    "description": "Symbolizes emotional peace as a settled stillness.",
    "visualBrief": "A level horizon and one still point, widely spaced."
  },
  "E-RADIANCE-001": {
    "description": "Symbolizes warm emotional radiance that glows outward without a scene.",
    "visualBrief": "A warm center with a short, even corona and transparent corners."
  },
  "M-CLARITY-001": {
    "description": "Symbolizes clear, steady thought with space between ideas.",
    "visualBrief": "Separated thought-marks on a clean axis, nothing muddy between them."
  },
  "M-MASTERY-001": {
    "description": "Symbolizes calm self-mastery as steadiness, not domination.",
    "visualBrief": "A composed vertical form holding its center while a smaller motion settles."
  },
  "M-CONFIDENCE-001": {
    "description": "Symbolizes confident thought that is upright and unforced.",
    "visualBrief": "A firm upright mark with a clear base and no extra ornament."
  },
  "C-PROSPERITY-001": {
    "description": "Symbolizes an assumption of established prosperity. This is not a financial promise.",
    "visualBrief": "A modest, balanced store of forms, complete and unexaggerated."
  },
  "C-STABILITY-001": {
    "description": "Symbolizes stable material circumstances. This is not a financial promise.",
    "visualBrief": "A wide level base under a simple dwelling mark."
  },
  "C-HARMONY-001": {
    "description": "Symbolizes harmonious life circumstances as parts that fit without forcing.",
    "visualBrief": "Four different marks sharing one balanced center."
  }
}

export const OVERLAP_GROUPS: readonly (readonly string[])[] = [
  [
    "Warm Hands",
    "Warm Feet",
    "Limb Warmth",
    "Blood Warmth",
    "Skin Warmth",
    "Peripheral Flow"
  ],
  [
    "Quiet Joy",
    "Lightness",
    "Cheer",
    "Gladness",
    "Bright Mood"
  ],
  [
    "Inner Quiet",
    "Settled Feeling",
    "Soft Peace",
    "Emotional Stillness",
    "Calm Heart"
  ],
  [
    "Focused Attention",
    "Calm Focus",
    "Single Focus",
    "Ordered Attention",
    "Sustained Look"
  ],
  [
    "Steady Income",
    "Resource Flow",
    "Enough Supply",
    "Financial Calm",
    "Useful Surplus",
    "Grateful Abundance"
  ],
  [
    "Sleep Onset",
    "Deep Rest",
    "Sleep Depth",
    "Quiet Night",
    "Restful Body"
  ],
  [
    "Knee Ease",
    "Hip Mobility",
    "Joint Glide",
    "Flexible Range"
  ],
  [
    "Clear Speech",
    "Word Finding",
    "Precise Phrase",
    "Expressive Thought"
  ],
  [
    "Chosen Path",
    "Clear Direction",
    "Way Forward",
    "Settled Direction",
    "Next Horizon"
  ],
  [
    "Good Name",
    "Trusted Word",
    "Quiet Credibility",
    "Clean Reputation"
  ],
  [
    "Lung Comfort",
    "Airway Openness",
    "Chest Softness",
    "Diaphragm Ease"
  ],
  [
    "Gentle Hope",
    "Hopeful Mood",
    "Renewed Hope",
    "Dawn Feeling"
  ]
]

const overlapByName = new Map<string, string>()
for (const group of OVERLAP_GROUPS) {
  for (const name of group) {
    const others = group.filter((item) => item !== name)
    overlapByName.set(name, `Related to ${others.join(', ')}. The meaning and the geometry stay distinct.`)
  }
}

export function briefFor(name: string): ConceptBrief {
  const brief = BRIEFS[name]
  if (!brief) {
    throw new Error(`Missing sigil brief for ${name}.`)
  }
  return brief
}

export function overlapNoteFor(name: string) {
  return overlapByName.get(name) ?? null
}

export function stagedPilotRefinement(publicCode: string) {
  return STAGED[publicCode] ?? null
}
