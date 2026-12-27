import type { Place, Region, Workplace } from './types.ts';

/** [code, names and large cities] for the places that show up on these boards. */
const COUNTRIES: [string, string[], string[]][] = [
  ['IN', ['india'], ['bengaluru', 'bangalore', 'mumbai', 'delhi', 'new delhi', 'gurugram', 'gurgaon', 'noida', 'hyderabad', 'pune', 'chennai', 'kolkata', 'ahmedabad', 'surat', 'vadodara', 'jaipur', 'kochi', 'indore', 'lucknow', 'chandigarh', 'coimbatore', 'nagpur', 'gandhinagar']],
  ['US', ['united states', 'usa', 'us', 'u\\.s\\.', 'u\\.s\\.a\\.', 'california', 'texas', 'virginia', 'washington', 'colorado', 'arizona', 'new jersey', 'pennsylvania', 'massachusetts', 'illinois', 'florida', 'georgia', 'oregon', 'utah', 'hawaii', 'north carolina', 'maryland', 'ohio', 'michigan', 'minnesota', 'nevada', 'tennessee', 'missouri', 'connecticut'], ['bellevue', 'sf bay area', 'bay area', 'mclean', 'tysons', 'philadelphia', 'san diego', 'dallas', 'houston', 'phoenix', 'portland','san francisco', 'new york', 'nyc', 'seattle', 'austin', 'boston', 'chicago', 'los angeles', 'denver', 'atlanta', 'san mateo', 'palo alto', 'mountain view', 'san jose', 'washington,? d\\.?c\\.?', 'sunnyvale', 'miami']],
  ['CA', ['canada', 'ontario', 'british columbia', 'quebec', 'alberta'], ['toronto', 'vancouver', 'montreal', 'ottawa', 'waterloo']],
  ['GB', ['united kingdom', 'uk', 'england', 'scotland'], ['london', 'manchester', 'edinburgh', 'bristol', 'cambridge']],
  ['IE', ['ireland'], ['dublin']],
  ['DE', ['germany', 'deutschland'], ['berlin', 'munich', 'hamburg']],
  ['FR', ['france'], ['paris']],
  ['NL', ['netherlands'], ['amsterdam']],
  ['ES', ['spain'], ['madrid', 'barcelona']],
  ['PT', ['portugal'], ['lisbon', 'porto']],
  ['PL', ['poland'], ['warsaw', 'krakow', 'kraków', 'wroclaw']],
  ['RO', ['romania'], ['bucharest']],
  ['SE', ['sweden'], ['stockholm']],
  ['DK', ['denmark'], ['copenhagen', 'aarhus']],
  ['CH', ['switzerland'], ['zurich', 'zürich']],
  ['RS', ['serbia'], ['belgrade']],
  ['IL', ['israel'], ['tel aviv']],
  ['AE', ['united arab emirates', 'uae'], ['dubai', 'abu dhabi']],
  ['SG', ['singapore'], []],
  ['JP', ['japan'], ['tokyo']],
  ['KR', ['south korea', 'korea'], ['seoul']],
  ['CN', ['china'], ['beijing', 'shanghai', 'shenzhen']],
  ['AU', ['australia'], ['sydney', 'melbourne', 'brisbane']],
  ['NZ', ['new zealand'], ['auckland']],
  ['PH', ['philippines'], ['manila']],
  ['ID', ['indonesia'], ['jakarta']],
  ['VN', ['vietnam'], ['ho chi minh', 'hanoi']],
  ['BR', ['brazil', 'brasil'], ['são paulo', 'sao paulo']],
  ['MX', ['mexico'], ['mexico city', 'guadalajara']],
  ['AR', ['argentina'], ['buenos aires']],
  ['CO', ['colombia'], ['bogota', 'bogotá', 'medellin']],
  ['GR', ['greece'], ['athens']],
  ['TW', ['taiwan'], ['taipei']],
  ['NO', ['norway'], ['oslo']],
  ['FI', ['finland'], ['helsinki']],
  ['IT', ['italy'], ['milan', 'rome']],
  ['HU', ['hungary'], ['budapest']],
  ['CZ', ['czechia', 'czech republic'], ['prague']],
  ['AT', ['austria'], ['vienna']],
  ['BE', ['belgium'], ['brussels']],
  ['LU', ['luxembourg'], []],
  ['EE', ['estonia'], ['tallinn']],
  ['LT', ['lithuania'], ['vilnius']],
  ['BG', ['bulgaria'], ['sofia']],
  ['UA', ['ukraine'], ['kyiv']],
  ['TR', ['turkey', 'türkiye'], ['istanbul']],
  ['CR', ['costa rica'], ['heredia']],
  ['CL', ['chile'], ['santiago']],
  ['PE', ['peru'], ['lima']],
  ['ZA', ['south africa'], ['johannesburg', 'cape town']],
  ['EG', ['egypt'], ['cairo']],
  ['NG', ['nigeria'], ['lagos']],
  ['KE', ['kenya'], ['nairobi']],
  ['SA', ['saudi arabia', 'ksa'], ['riyadh']],
  ['QA', ['qatar'], ['doha']],
  ['MY', ['malaysia'], ['kuala lumpur']],
  ['TH', ['thailand'], ['bangkok']],
  ['HK', ['hong kong'], []],
  ['PK', ['pakistan'], ['karachi', 'lahore']],
  ['BD', ['bangladesh'], ['dhaka']],
  ['LK', ['sri lanka'], ['colombo']],
  ['BM', ['bermuda'], []],
];

const REGIONS: [Region, RegExp][] = [
  ['worldwide', /\b(anywhere|worldwide|global(ly)?)\b/i],
  ['apac', /\b(apac|asia([- ]pacific)?)\b/i],
  ['emea', /\bemea\b/i],
  ['europe', /\b(europe|european union|EU)\b/i],
  ['americas', /\b(americas|north america|amer)\b/i],
  ['latam', /\b(latam|latin america)\b/i],
];

const word = (alternatives: string[]) =>
  new RegExp(`(?<![\\p{L}])(?:${alternatives.join('|')})(?![\\p{L}])`, 'iu');

const MATCHERS = COUNTRIES.map(([code, names, cities]) => ({
  code,
  name: word(names),
  cities: cities.map((c) => ({ re: word([c]), name: c.replace(/,\?.*|\\.*/g, '') })),
}));

const US_STATE = /(?:,|\b[Rr]emote\s*-)\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/;

const CITY_ALIASES: Record<string, string> = { bangalore: 'bengaluru', gurgaon: 'gurugram', nyc: 'new york' };
export const normalizeCity = (city: string) => CITY_ALIASES[city.trim().toLowerCase()] ?? city.trim().toLowerCase();

export function parsePlace(locations: string[], hint: Workplace, countryHints: string[] = []): Place {
  const countries = new Set(countryHints.map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)));
  const regions = new Set<Region>();
  const cities = new Set<string>();
  let saysRemote = false;
  let saysHybrid = false;

  for (const segment of locations.flatMap((l) => l.split(/[;|•]|\s+or\s+/))) {
    if (/\bremote\b|\bdistributed\b|\bwork from home\b|\bhome[- ]based\b/i.test(segment)) saysRemote = true;
    if (/\bhybrid\b/i.test(segment)) saysHybrid = true;
    for (const [region, re] of REGIONS) if (re.test(segment)) regions.add(region);
    let found = false;
    for (const m of MATCHERS) {
      if (m.name.test(segment)) {
        countries.add(m.code);
        found = true;
      }
      for (const city of m.cities) {
        if (city.re.test(segment)) {
          countries.add(m.code);
          cities.add(normalizeCity(city.name));
          found = true;
        }
      }
    }
    if (!found && US_STATE.test(segment)) countries.add('US');
  }

  let workplace = hint;
  if (workplace === 'unknown') {
    if (saysHybrid) workplace = 'hybrid';
    else if (saysRemote) workplace = 'remote';
    else if (cities.size > 0) workplace = 'onsite';
  }
  return { workplace, countries: [...countries].sort(), regions: [...regions].sort(), cities: [...cities].sort() };
}
