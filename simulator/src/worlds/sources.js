// Source register. Each entry says what the figure IS and what it is NOT.
// Macro figures here are display-only context. finance.js never imports this file.
export const SOURCES = {
  H1: {
    title: 'NHS England: Princess Alexandra Hospital NHS Trust, wireless trialist case study (RTLS)',
    url: 'https://digital.nhs.uk/services/networks-and-connectivity-centre-of-excellence/innovation-and-strategy/wireless-trialist-case-studies/princess-alexandra-hospital-nhs-trust/',
    year: 'Page last edited 24 Apr 2025', type: 'Public-sector case study',
    claim: 'Average device search time fell from about an hour to about ten minutes after tagged real-time location tracking.',
    notThis: 'Not an Omniscia result, not a national loss estimate, not evidence that tag-free sensing performs better. This is the existing tagged alternative.',
  },
  H1b: {
    title: 'NHS England: An introduction to real-time location systems',
    url: 'https://digital.nhs.uk/services/networks-and-connectivity-centre-of-excellence/knowledge-products-and-artefacts/advice-and-guidance/an-introduction-to-real-time-location-systems/',
    year: 'n.d.', type: 'Public-sector guidance', claim: 'Reference for the tagged RTLS alternative workflow.', notThis: 'No performance figure used.',
  },
  D1: {
    title: 'GAO-27-108713, F-35 Program: DOD Needs to Strengthen Oversight of Tens of Billions of Dollars in Parts',
    url: 'https://www.gao.gov/products/gao-27-108713',
    year: 'Published 9 Nov 2026', type: 'US government audit report',
    claim: 'About 26 million F-35 parts valued around US$31 billion across 700+ facilities, with incomplete records and physical inventory procedures that did not adequately verify existence and completeness. As of March 2026 the program did not know the status of over US$85 million in lost parts previously reported.',
    notThis: 'US$31 billion is the value of the parts pool, NOT a loss. Neither figure is a recoverable onsite search opportunity.',
  },
  D1b: {
    title: 'GAO-23-106098 (historical background on F-35 parts losses and reporting)',
    url: 'https://www.gao.gov/products/gao-23-106098',
    year: 'Published 23 May 2023', type: 'US government audit report',
    claim: 'Earlier discussion of losses and weak reporting/review.', notThis: 'Historical. Do not add to 2026 figures. Missing records, offsite loss, consumption, theft and misplacement need different remedies.',
  },
  W1: {
    title: 'NRF National Retail Security Survey 2023',
    url: 'https://nrf.com/research/national-retail-security-survey-2023',
    year: 'Fiscal 2022 data, published Sep 2023', type: 'Industry association survey',
    claim: 'Estimated US$112.1 billion in retail shrink for fiscal 2022, from an average shrink rate of 1.6% applied to retail sales.',
    notThis: 'Historical US retail estimate. Not current warehouse loss. Shrink is mostly theft and process error; theft is not recoverable by search.',
  },
  W1b: {
    title: 'DeHoratius & Raman (2008), Inventory Record Inaccuracy, Management Science',
    url: 'https://pubsonline.informs.org/doi/abs/10.1287/mnsc.1070.0789?journalCode=mnsc',
    year: '2008', type: 'Peer-reviewed study (abstract reviewed)',
    claim: '65% of nearly 370,000 inventory records were inaccurate across 37 stores of one retailer.',
    notThis: 'One retailer, historical. Not a present-day industry error rate or a count of missing objects.',
  },
  I1: {
    title: 'Siemens / Senseye, The True Cost of Downtime 2024',
    url: 'https://assets.new.siemens.com/siemens/assets/api/uuid:1b43afb5-2d07-47f7-9eb7-893fe7d0bc59/TCOD-2024_original.pdf',
    year: '2024', type: 'Vendor research estimate',
    claim: 'Nearly US$1.4 trillion a year in unplanned downtime for the world’s 500 biggest companies, about 11% of revenue.',
    notThis: 'All causes of downtime. Not misplacement-only, not Omniscia TAM, not an attainable saving.',
  },
  I1b: {
    title: 'Sphera 2026 MRO Survey Report',
    url: 'https://sphera.com/resources/report/2026-sphera-mro-survey-report/',
    year: '2026', type: 'Vendor-sponsored survey (201 leaders)',
    claim: 'Broad critical-parts activities and related data and delay problems.',
    notThis: 'Does not isolate onsite misplacement or the share Omniscia could fix.',
  },
  T1: {
    title: 'MITO (arXiv 2502.10259 v4)', url: 'https://arxiv.org/html/2502.10259v4', year: '2025', type: 'Research paper',
    claim: 'Controlled mmWave acquisition and reconstruction method.', notThis: 'Not this team’s device. No score becomes Omniscia performance.',
  },
  T2: {
    title: 'mmNorm', url: 'https://laura-dodds.github.io/papers/mmNorm.pdf', year: '2025', type: 'Research paper',
    claim: 'Controlled-viewpoint mmWave surface reconstruction.', notThis: 'Informs the need for an acquisition strategy only.',
  },
  C1: {
    title: 'Palantir TITAN (comparator lead)', url: 'https://www.palantir.com/titan/', year: 'n.d.', type: 'Company page',
    claim: 'Sensor integration and operational data overlap.', notThis: 'A diligence lead, not a partner and not an exact equivalent.',
  },
  C2: {
    title: 'Vayyar public safety (comparator lead)', url: 'https://vayyar.com/public-safety/', year: 'n.d.', type: 'Company page',
    claim: 'Markets concealed-object imaging.', notThis: 'Rules out “nobody does this”. Not proof we can build the same.',
  },
};
