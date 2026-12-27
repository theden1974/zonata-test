// Welk moment van de dag hoort bij deze tijd? Het bos volgt de zon (M0.72).
// De regio komt uit de tijdzone die de browser al kent: geen locatievraag, niets opgeslagen of verstuurd.
const PLEK = { // tijdzone: [breedte, lengte]
  'Europe/Amsterdam': [52.1, 5.3], 'Europe/Brussels': [50.8, 4.4], 'Europe/Luxembourg': [49.6, 6.1], 'Europe/Paris': [48.9, 2.3],
  'Europe/Berlin': [52.5, 13.4], 'Europe/Zurich': [47.4, 8.5], 'Europe/Vienna': [48.2, 16.4], 'Europe/London': [51.5, -0.1],
  'Europe/Dublin': [53.3, -6.3], 'Europe/Madrid': [40.4, -3.7], 'Europe/Lisbon': [38.7, -9.1], 'Europe/Rome': [41.9, 12.5],
  'Europe/Copenhagen': [55.7, 12.6], 'Europe/Stockholm': [59.3, 18.1], 'Europe/Oslo': [59.9, 10.8], 'Europe/Helsinki': [60.2, 24.9],
  'Europe/Warsaw': [52.2, 21.0], 'Europe/Prague': [50.1, 14.4], 'Europe/Athens': [38.0, 23.7], 'Europe/Istanbul': [41.0, 29.0],
  'America/Paramaribo': [5.85, -55.2], 'America/Curacao': [12.1, -68.9], 'America/Aruba': [12.5, -70.0], 'America/Kralendijk': [12.2, -68.3],
  'America/New_York': [40.7, -74.0], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105.0], 'America/Los_Angeles': [34.1, -118.2],
  'Asia/Dubai': [25.2, 55.3], 'Asia/Kolkata': [22.6, 88.4], 'Asia/Jakarta': [-6.2, 106.8], 'Asia/Shanghai': [31.2, 121.5],
  'Asia/Tokyo': [35.7, 139.7], 'Australia/Sydney': [-33.9, 151.2], 'Pacific/Auckland': [-36.8, 174.8]
};
const RAD = Math.PI / 180;

// uren op de eigen klok: eerste licht, zonsondergang, donker
export function zon(d = new Date(), zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const verschil = -d.getTimezoneOffset() / 60;
  // onbekende tijdzone: de daglengte van Nederland, met de zon om twaalf uur op het hoogst
  const [br, le] = PLEK[zone] || [52.1, verschil * 15];
  const n = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (n - 1);
  const tijdsverschil = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const middag = (720 - 4 * le - tijdsverschil) / 60 + verschil;
  const halveDag = hoogte => Math.acos(Math.max(-1, Math.min(1, (Math.sin(hoogte * RAD) - Math.sin(br * RAD) * Math.sin(dec)) / (Math.cos(br * RAD) * Math.cos(dec))))) / RAD / 15;
  return { licht: middag - halveDag(-6), onder: middag + halveDag(-0.833), donker: middag + halveDag(-6) };
}

// ochtend: eerste licht tot 11 uur · middag: tot een uur voor zonsondergang · avond: tot het donker is · nacht: de rest
export function momentVan(d = new Date(), zone) {
  const u = d.getHours() + d.getMinutes() / 60, z = zon(d, zone);
  return u < z.licht || u >= z.donker ? 'nacht' : u < 11 ? 'ochtend' : u < z.onder - 1 ? 'middag' : 'avond';
}
