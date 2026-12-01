// Every word in the LinenCheck simulator lives here. Rules: no invented numbers, customers, quotes or results.
// Figures carry a source id (SOURCES below) or are labelled as an illustrative assumption.

export const LINKS = { waitlist: 'https://omniscia-waitlist.vercel.app/?src=linencheck', waitlistLabel: 'omniscia-waitlist.vercel.app' };
export const CHIP = 'Synthetic concept · sensing unvalidated';

// ---------- source register: what each figure IS and is NOT ----------
export const SOURCES = {
  S1: {
    title: '3sHealth: Foreign objects in linen (FOIL)', url: 'https://3shealth.ca/linen-foreign-objects', year: 'Aug 2019 figures', type: 'Provincial shared-services provider (Saskatchewan)',
    claim: 'In Aug 2019 alone, over $15,000 of medical equipment (6 syringe pumps, 3 SpO2 monitors, a thermometer, a telemetry transmitter), over 2 lb of needles and almost 100 other sharps arrived at K-Bro in soiled linen. Over 2,000 flannels ruined by tape each month. Two nurses used their break to find a patient\'s iPad in a soiled linen bag. Rings, phones and clothing go unclaimed.',
    notThis: 'One month, one province, one plant. Not a national rate, not a per-bag rate, and the equipment was not necessarily lost for good.',
  },
  S2: {
    title: '3sHealth news: FOIL success replicated in Saskatchewan\'s largest facilities', url: 'https://3shealth.ca/news-and-publications/foil-success-replicated-in-saskatchewan-s-largest-facilities', year: 'n.d.', type: 'Provincial shared-services news',
    claim: 'About 186 sharps and needles a month in Saskatchewan Health Authority linen. Dentures, phones and jewelry are regularly found.',
    notThis: 'Counts at the plant. Says nothing about how many were caught on the ward, and is not our result.',
  },
  S3: {
    title: 'British Dental Journal 2017: dentures lost in hospital', url: 'https://www.nature.com/articles/sj.bdj.2017.728', year: '2017 (data 2011 to 2016)', type: 'Peer-reviewed (FOI survey of 11 NHS trusts)',
    claim: '695 dentures lost across 11 trusts, £357,672 paid to replace them (about £515 each). The BDA extrapolates about 9,500 dentures a year lost in NHS hospitals in England, about £1M.',
    notThis: 'England, not Canada. The £515 is a replacement payout, not the full cost to the patient (6 to 8 weeks without teeth).',
  },
  S4: {
    title: 'British Dental Journal 2023: dentures lost in community residential settings', url: 'https://www.nature.com/articles/s41415-023-6714-8', year: '2023', type: 'Peer-reviewed survey',
    claim: 'At least 10,205 dentures a year lost in community residential settings and never found, over £3M. 60% of responders reported no dentures labelled.',
    notThis: 'Care homes in the UK. Context for the long-term care step, not the hospital beachhead.',
  },
  S5: {
    title: 'NHS Kent Community Health: safe denture care leaflet', url: 'https://www.kentcht.nhs.uk/wp-content/uploads/2020/06/safe-denture-care-leaflet.pdf', year: '2020', type: 'NHS patient leaflet',
    claim: 'Over 14,000 dentures lost in hospitals and care homes in England each year. Most common places: bed linen, wrapped in tissue on meal trays, during transfer. Remaking a denture can take 6 to 8 weeks.',
    notThis: 'A leaflet figure without a published method. Used for where items get lost, not for sizing.',
  },
  S6: {
    title: 'NHS audiology policies on hearing aids lost as an inpatient', url: null, year: 'Various trusts (e.g., St George\'s, East Kent, Gloucestershire)', type: 'NHS trust policy pages',
    claim: 'Hearing aids lost as a hospital inpatient or in a care home are exempt from the patient charge, so the system absorbs the cost. Some trusts note it may be chargeable to the hospital or care home.',
    notThis: 'No cost figure. The hearing aid value in the calculator is an assumption.',
  },
  S7: {
    title: 'Needlestick injury cost: systematic review (Infect Control Hosp Epidemiol 2016, via Becker\'s)', url: null, year: '2016', type: 'Systematic review',
    claim: 'Median aggregate cost US$747 per injury (range 199 to 1,691).',
    notThis: 'US dollars and US settings. The calculator converts at an illustrative 1.38 CAD/USD. Not the chance that a sharp in linen injures someone.',
  },
  S8: {
    title: 'Sensors 2022, dual-energy X-ray for laundry (Fraunhofer DE-XRT), citing a laundry-worker study', url: null, year: '2022', type: 'Peer-reviewed engineering paper',
    claim: '67.9% of hospital laundry workers were exposed to sharp objects in one cited study. Laundry plants already buy X-ray foreign-object detection.',
    notThis: 'Exposure, not injury rate. Plant-side X-ray is the alternative we complement, not a result of ours.',
  },
  S9: {
    title: 'Nurse search time (GE Healthcare; TRIMEDX survey; Nursing Times 2009; via HIMSS / Becker\'s)', url: null, year: 'Various', type: 'Vendor studies and a nursing survey',
    claim: 'GE: 21 min per shift searching. TRIMEDX: 45 to 60 min per shift finding equipment or making sure it is clean. Nursing Times 2009: over a third of nurses spend an hour or more per shift.',
    notThis: 'Per shift and mostly about equipment, not per lost patient item. Our 30 min per item is an assumption informed by these.',
  },
  S10: {
    title: 'Harborview ED lost property (clinician.com) and Beryl Institute 2024 "Where Are My Things?"', url: null, year: '2004 and 2024', type: 'Trade press and practice handbook',
    claim: '300 lost-property incidents in one ED in a single year (2004). Patient-belongings loss is a persistent problem for nearly all hospitals (2024).',
    notThis: 'One US ED, two decades ago. Shows the problem is old, not how big it is in Canada today.',
  },
  S11: {
    title: 'NHS England: Princess Alexandra Hospital RTLS case study', url: 'https://digital.nhs.uk/services/networks-and-connectivity-centre-of-excellence/innovation-and-strategy/wireless-trialist-case-studies/princess-alexandra-hospital-nhs-trust/', year: 'Page edited Apr 2025', type: 'Public-sector case study',
    claim: 'Equipment search fell from about 60 to about 10 min after tagging. Tagging 298 devices took 4 people 2 weeks.',
    notThis: 'The tagged alternative, for equipment only. You can\'t tag a patient\'s denture at admission.',
  },
  S12: {
    title: 'K-Bro Linen Inc. annual report and Q4 2025 call', url: null, year: '2025', type: 'Public company disclosure',
    claim: 'Largest healthcare and hospitality laundry processor in Canada, 2025 revenue about CAD 507M. Named as the receiving plant in the 3sHealth FOIL campaign.',
    notThis: 'Not a partner or customer of Omniscia. Shown as the place the linen goes.',
  },
  S13: {
    title: 'CIHI: long-term care homes in Canada', url: null, year: 'Recent', type: 'Canadian Institute for Health Information',
    claim: '2,076 long-term care homes in Canada.',
    notThis: 'A count of homes, not a market size or a demand signal.',
  },
  S14: {
    title: 'mmWave research we build on: MITO (arXiv 2502.10259), mmNorm, mSense, FuseBot, Wave-Former', url: 'https://arxiv.org/html/2502.10259v4', year: '2024 to 2025', type: 'Research papers (lab setups)',
    claim: 'Controlled scan apertures of about 55×22 to 60×45 cm recover hidden objects; reported lab figures include materials ~93% (mSense), 95% retrieval with RF+vision over 181 trials (FuseBot), 72% recall (Wave-Former). Cloth is largely transparent to mmWave; water strongly attenuates it.',
    notThis: 'Lab results by other teams. None of these numbers is Omniscia performance, and none was measured on wet hospital linen.',
  },
  S15: {
    title: 'Plant-side alternatives: Inwatec ODIN X-ray, metal detectors, education', url: null, year: 'Current', type: 'Products and practice',
    claim: 'Laundry plants buy X-ray foreign-object scanners. Metal detectors miss acrylic and plastic. FOIL education asks staff to strip beds piece by piece.',
    notThis: 'Plant X-ray is shielded, centralized and ionizing, so it can\'t sit on a ward. It catches items after they have left the patient.',
  },
};

// ---------- the story bag and the failure cases (all run through the real engine) ----------
export const TAG = 'Room 3 · Bed B';
export const STORY_BAG = {
  layers: 8, wetness: 'dry', frame: true,
  items: [
    { id: 'denture-in-tissue', kind: 'denture', x: -0.45, y: -0.4, d: 0.15 },
    { id: 'hearing-aid', kind: 'hearing', x: 0.45, y: 0.4, d: 0.35 },
    { id: 'needle', kind: 'needle', x: -0.15, y: 0.35, d: 0.55 },
    { id: 'syringe-pump', kind: 'pump', x: 0.3, y: -0.3, d: 0.85 },
  ],
};
export const LIMIT_CASES = [
  { id: 'wet', title: 'Wet linen', bag: { ...STORY_BAG, wetness: 'wet' }, opts: { calibrated: true }, scans: ['mmwave'], then: 'lowband', say: 'Water soaks up mmWave. The scan says so instead of guessing.' },
  { id: 'similar', title: 'Two similar items', bag: { layers: 6, wetness: 'dry', items: [{ kind: 'denture', x: 0.1, y: 0.1, d: 0.3 }, { kind: 'hearing', x: 0.2, y: 0.15, d: 0.33 }] }, opts: {}, scans: ['mmwave'], say: 'Same size, same weak return. It flags both and does not pick.' },
  { id: 'frame', title: 'Metal cart frame', bag: { layers: 6, wetness: 'dry', frame: true, items: [] }, opts: { calibrated: false }, scans: ['mmwave'], fix: { calibrated: true }, say: 'Strong edge returns until an empty-hamper calibration removes them.' },
  { id: 'empty', title: 'Empty bag', bag: { layers: 6, wetness: 'dry', items: [] }, opts: {}, scans: ['mmwave'], say: 'Nothing above threshold, and no false alarm.' },
];

// ---------- guided story: 8 beats ----------
// title: [before, italic word, after]. say: what Rachel says (also in README).
export const BEATS = [
  {
    id: 'strip', cam: 'room3', short: 'Bed stripping',
    eyebrow: '1 · Room 3, Bed B · shift change',
    title: ['A denture leaves with the ', 'sheets', '.'],
    body: 'Bed B is stripped. The patient\'s denture is wrapped in a tissue on the meal tray, and the hearing aid is in the sheets. All of it goes into the soiled-linen hamper.',
    say: 'This is an inpatient unit. Room 3, Bed B gets stripped at shift change. The denture is in a tissue on the meal tray, the hearing aid is in the sheets, and it all goes in the hamper. NHS guidance names exactly these two spots: bed linen and tissue on meal trays.',
  },
  {
    id: 'without', cam: 'truck', short: 'Without it',
    eyebrow: '2 · Today, without LinenCheck',
    title: ['By noon it\'s on a ', 'truck', '.'],
    body: 'The bag is tied and sent to the laundry plant. Nobody knows what was inside until the patient asks for their teeth.',
    say: 'Today the bag gets tied and trucked to the plant. At lunch the patient asks for their denture. Two nurses search for half an hour or more. If it turns up, it turns up at the plant days later. In the same load: a syringe pump, and a needle that a laundry worker has to deal with. In Saskatchewan, one month of this was over 15,000 dollars of equipment and over 2 pounds of needles.',
  },
  {
    id: 'scan', cam: 'hamper', short: 'Lid scan',
    eyebrow: '3 · With LinenCheck',
    title: ['The lid closes and ', 'looks', ' inside.'],
    body: 'LinenCheck lives in the hamper lid. When the bag is closed, a non-ionizing mmWave scan passes through the linen. At first it only knows that something is there.',
    say: 'With LinenCheck, the scanner is built into the hamper lid. Close the lid and it scans through the linen. Cloth is mostly transparent to millimetre wave, which is the easy case for radar. First all it sees is anonymous returns: something is there.',
  },
  {
    id: 'infer', cam: 'hamperClose', short: 'What it says',
    eyebrow: '4 · What the scan can honestly say',
    title: ['Four things, and roughly ', 'where', '.'],
    body: 'Each return gets a class from size, shape and material, a spot in the bag and an uncertainty band. No names, no confidence percentages.',
    say: 'Then it classifies by size, shape and material. Two small rigid objects: possible denture or hearing aid, and it can\'t tell which is which. Elongated metal: possible sharp. Large electronics: possible pump. Each with a spot in the bag and a plus-minus.',
  },
  {
    id: 'retrieve', cam: 'hamperStaff', short: 'Retrieve',
    eyebrow: '5 · Retrieve and verify',
    title: ['Back to Bed B the same ', 'shift', '.'],
    body: 'Staff open the bag at the flagged spot and confirm by eye. The find is logged to the room tag typed when the bag was closed. The sharp is handled with care, the pump goes back to the unit.',
    say: 'Staff reach in at the flagged spot, not the whole bag. A person confirms what it is. It\'s logged to Room 3, Bed B, so the denture is back the same shift. The sharp gets flagged handle-with-care, and the pump goes back to the unit instead of the plant.',
  },
  {
    id: 'limits', cam: 'hamperWet', short: 'Where it fails',
    eyebrow: '6 · Where it struggles, shown on purpose',
    title: ['The hard bags, ', 'honestly', '.'],
    body: 'Same engine, harder bags. Wet linen soaks up the signal. Similar items stay ambiguous. A metal frame has to be calibrated out. An empty bag must say nothing.',
    say: 'Here\'s where it struggles, on purpose. Soiled linen is often wet, and water absorbs millimetre wave. So it drops to low confidence and asks for a re-scan or a hand check. Two similar items stay ambiguous. The metal cart frame gets calibrated out. And an empty bag says nothing: no false alarm. Wet linen is the first thing our bench test has to answer.',
  },
  {
    id: 'dashboard', cam: 'unit', short: 'Unit view',
    eyebrow: '7 · What the unit manager sees',
    title: ['One unit, one ', 'month', '.'],
    body: 'Items caught, value kept, sharps flagged and search time avoided. Every number here is illustrative, comes from editable inputs, and shows its source.',
    say: 'This is what a unit manager would see. Every number here is illustrative: it\'s a model with editable inputs, and each input shows its source. The one input nobody has measured is how many items end up in linen per bag. That\'s the first thing we measure in discovery.',
  },
  {
    id: 'expand', cam: 'world', short: 'Expansion',
    eyebrow: '8 · Where it goes next',
    title: ['One hamper first. Then the physical ', 'world', '.'],
    body: 'The same fixed station, placed wherever linen and belongings pass one point. Each step is gated on evidence from the one before.',
    say: 'We start with one hamper on one unit. Then every soiled utility room in the hospital, then the health authority. The same fixed station fits a long-term care laundry room, a hotel housekeeping cart bay, and the intake at the laundry plant. Then storerooms. That\'s the path to search the physical world, and each step has to earn the next.',
  },
];

// ---------- "without" timeline (illustrative clock; sources on the facts) ----------
export const TIMELINE = [
  { t: '07:50', what: 'Bag tied in the soiled utility room. Contents unknown.' },
  { t: '11:00', what: 'Cart goes down to the dock. Truck leaves for the laundry plant.' },
  { t: '12:30', what: 'Patient asks for their denture at lunch. A complaint is opened.', src: 'S10' },
  { t: '12:40', what: 'Two nurses search the room and the bins, 30 to 60 min.', src: 'S9', tag: 'assumption' },
  { t: 'Day 2+', what: 'Found at the plant days later, or never. A new denture takes 6 to 8 weeks.', src: 'S5' },
  { t: 'Same load', what: 'A syringe pump leaves the unit (equipment in linen: S1). A needle reaches a laundry worker.', src: 'S1', hazard: true },
];

// ---------- expansion ladder ----------
export const LADDER = [
  { k: 'One unit', where: 'Hamper-lid station in one soiled utility room', gate: 'Bench test passes on dry and wet linen. One unit agrees to a pilot.' },
  { k: 'One hospital', where: 'A station in every soiled utility room', gate: 'Pilot shows items caught that would have left. Staff keep using it.' },
  { k: 'Health authority', where: 'Many hospitals, one linen contract', gate: 'Linen services and patient relations buy for many sites (VCH, 3sHealth).', src: 'S1' },
  { k: 'Long-term care', where: 'Station in the residents\' laundry room', gate: 'Same lost dentures and hearing aids. 2,076 homes in Canada.', src: 'S13' },
  { k: 'Hotels', where: 'Scan bay for housekeeping carts', gate: 'The same laundry channel serves hospitality linen.', src: 'S12' },
  { k: 'Laundry-plant intake', where: 'Station at the plant\'s soiled intake', gate: 'Complements plant X-ray. Non-ionizing, so it can sit beside staff.', src: 'S15' },
  { k: 'Storerooms and staging', where: 'Fixed scan bays at intake points', gate: 'Non-metal shelving only. Metal bins block mmWave.' },
  { k: 'Search the physical world', where: 'Ctrl+F for physical space', gate: 'Each step has to earn the next.', final: true },
];
export const NEXT_STEP = 'Proposed next: talk to environmental services and unit clerks at VGH and UBC Hospital, 3sHealth linen services, K-Bro and patient relations. Bench test a real hamper: 4 item types, dry and wet, 3 depths, pre-registered. No customer interviews in this segment yet.';

// ---------- calculator inputs: label, unit, where the value comes from ----------
export const INPUT_INFO = {
  beds: { label: 'Beds on the unit', unit: 'beds', src: null, note: 'Assumption. Typical medical unit size, not a specific hospital.' },
  bagsPerBedDay: { label: 'Linen bags per bed per day', unit: 'bags', src: null, note: 'Assumption. To measure with EVS.' },
  itemsPer1000Bags: { label: 'Foreign objects per 1,000 bags', unit: 'items', src: 'S1', note: 'Assumption. Nobody has published a per-bag rate. S1 and S2 show it is common, not how common. The first number to measure.' },
  captureRate: { label: 'Capture rate (share caught)', unit: '0 to 1', src: 'S14', note: 'Assumption. Sensing is unvalidated. Lab papers are not our performance.' },
  neverBackShare: { label: 'Share that never comes back once it leaves', unit: '0 to 1', src: 'S1', note: 'Assumption. S1 says rings and phones go unclaimed; equipment often returns late.' },
  searchMinPerItem: { label: 'Staff search minutes per lost item', unit: 'min', src: 'S9', note: 'Assumption informed by per-shift search studies (not per item).' },
  staffHourly: { label: 'Staff cost per hour', unit: 'CAD/h', src: null, note: 'Assumption. Loaded nursing cost, to confirm with a unit manager.' },
  sharpInjuryChance: { label: 'Chance a sharp in linen injures someone', unit: '0 to 1', src: 'S8', note: 'Assumption. S8 gives exposure (67.9%), not injury rate.' },
  sharpInjuryCost: { label: 'Cost per sharps injury', unit: 'CAD', src: 'S7', note: 'US$747 median (S7) × illustrative 1.38 CAD/USD ≈ CAD 1,030.' },
};
export const MIX_INFO = {
  denture: { src: 'S3', note: '£515 per replacement (S3) × illustrative 1.75 CAD/GBP ≈ CAD 900.' },
  hearing: { src: 'S6', note: 'Assumption. S6 shows the hospital absorbs it, no figure.' },
  glasses: { src: null, note: 'Assumption, no source yet.' },
  phone: { src: null, note: 'Assumption, no source yet.' },
  equipment: { src: 'S1', note: 'Over $15,000 ÷ 11 devices ≈ CAD 1,360 each (S1, Aug 2019). A lower bound.' },
  sharp: { src: 'S1', note: 'No resale value. Counted through injury cost below. Shares shaped by S1: sharps far outnumber devices.' },
};
export const MIX_NOTE = 'Item mix shares are assumptions shaped by S1 and S2 (sharps far outnumber devices; dentures, phones and jewelry are regularly found).';

export const ITEM_ICON = { denture: 'Denture', hearing: 'Hearing aid', glasses: 'Glasses', phone: 'Phone', pump: 'Syringe pump', needle: 'Needle' };
