import { useStore } from './store'

// Resident screens in English and Telugu (spec §10.2). Have a native speaker review the Telugu before the presentation.
const STRINGS = {
  daysLeft: { en: 'Days of water cover', te: 'మిగిలిన నీటి రోజులు' },
  daysLeftSub: { en: 'How long your stored water lasts at today’s use', te: 'ప్రస్తుత వాడకంతో నిల్వ నీరు ఎన్ని రోజులు సరిపోతుంది' },
  about: { en: 'About', te: 'సుమారు' },
  days: { en: 'days', te: 'రోజులు' },
  chanceEmpty: { en: 'chance the tank runs dry within 7 days', te: '7 రోజుల్లో ట్యాంక్ ఖాళీ అయ్యే అవకాశం' },
  orderBy: { en: 'Order tankers by', te: 'ట్యాంకర్లను ఈ తేదీలోగా బుక్ చేయండి' },
  bookTanker: { en: 'Book tanker', te: 'ట్యాంకర్ బుక్ చేయండి' },
  booked: { en: 'Tankers booked', te: 'ట్యాంకర్లు బుక్ అయ్యాయి' },
  borewells: { en: 'Borewell health', te: 'బోర్‌వెల్ ఆరోగ్యం' },
  recommended: { en: 'Recommended actions', te: 'సిఫార్సు చేసిన చర్యలు' },
  logStatus: { en: 'Log borewell status', te: 'బోర్‌వెల్ స్థితి నమోదు' },
  whatIf: { en: 'Open Scenario Simulator', te: 'సన్నివేశ సిమ్యులేటర్' },
  confidence: { en: 'Confidence', te: 'నమ్మకం' },
  mayFail: { en: 'may fail before the monsoon', te: 'వర్షాకాలానికి ముందు ఆగిపోవచ్చు' },
  lowRisk: { en: 'Low risk · beyond 6 months', te: 'తక్కువ ప్రమాదం · 6 నెలలకు పైగా' },
  waterTable: { en: 'Water table under your community', te: 'మీ కాలనీ కింద భూగర్భ జలమట్టం' },
  alerts: { en: 'Alerts', te: 'హెచ్చరికలు' },
  stored: { en: 'Water stored', te: 'నిల్వ నీరు' },
  residents: { en: 'Residents', te: 'నివాసితులు' },
  flats: { en: 'Flats', te: 'ఫ్లాట్లు' },
  supply: { en: 'Municipal supply', te: 'మునిసిపల్ సరఫరా' },
  tank14: { en: 'Your tank over the next 14 days', te: 'రాబోయే 14 రోజుల్లో మీ ట్యాంక్' },
  // Resident home sections (new; Telugu to be checked by a native speaker with the rest)
  yourBorewells: { en: 'Your borewells', te: 'మీ బోర్‌వెల్‌లు' },
  whatYouCanDo: { en: 'What you can do', te: 'మీరు ఏమి చేయవచ్చు' },
  yourGroundwater: { en: 'Your groundwater', te: 'మీ భూగర్భ జలం' },
  seeUnderground: { en: 'See it underground', te: 'భూగర్భంలో చూడండి' },
  likely: { en: 'likely', te: 'అంచనా' },
  empty: { en: 'Empty', te: 'ఖాళీ' },
  logShort: { en: 'Log status', te: 'స్థితి నమోదు' },
  daysOfWaterLeft: { en: 'days of water left', te: 'రోజుల నీరు మిగిలి ఉంది' },
} as const

export type StringKey = keyof typeof STRINGS

export function useT() {
  const { lang } = useStore()
  return (k: StringKey) => STRINGS[k][lang]
}
