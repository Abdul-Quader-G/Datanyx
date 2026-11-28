import { useStore } from './store'

// RWA screens in English and Telugu (§10.2). Have a native speaker review the Telugu before the demo.
const STRINGS = {
  daysLeft: { en: 'Days of water left', te: 'మిగిలిన నీటి రోజులు' },
  about: { en: 'About', te: 'సుమారు' },
  days: { en: 'days', te: 'రోజులు' },
  chanceEmpty: { en: 'chance the tank runs dry within 7 days', te: '7 రోజుల్లో ట్యాంక్ ఖాళీ అయ్యే అవకాశం' },
  orderBy: { en: 'Order tankers by', te: 'ట్యాంకర్లను ఈ తేదీలోగా బుక్ చేయండి' },
  bookTanker: { en: 'Book tanker', te: 'ట్యాంకర్ బుక్ చేయండి' },
  booked: { en: 'Tankers booked', te: 'ట్యాంకర్లు బుక్ అయ్యాయి' },
  borewells: { en: 'Borewells', te: 'బోర్‌వెల్‌లు' },
  recommended: { en: 'Recommended actions', te: 'సిఫార్సు చేసిన చర్యలు' },
  logStatus: { en: 'Log borewell status', te: 'బోర్‌వెల్ స్థితి నమోదు' },
  whatIf: { en: 'Try "what if"', te: 'ఒకవేళ ప్రయత్నించండి' },
  confidence: { en: 'Confidence', te: 'నమ్మకం' },
  dataTo: { en: 'Data to', te: 'డేటా' },
  mayFail: { en: 'may fail before the monsoon', te: 'వర్షాకాలానికి ముందు ఆగిపోవచ్చు' },
  lowRisk: { en: 'low risk · beyond 6 months', te: 'తక్కువ ప్రమాదం · 6 నెలలకు పైగా' },
  waterTable: { en: 'Water table under your community', te: 'మీ కాలనీ కింద భూగర్భ జలమట్టం' },
  alerts: { en: 'Alerts', te: 'హెచ్చరికలు' },
} as const

export type StringKey = keyof typeof STRINGS

export function useT() {
  const { lang } = useStore()
  return (k: StringKey) => STRINGS[k][lang]
}
