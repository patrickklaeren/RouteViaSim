import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs'
const directory = 'node_modules/soaring-symbols/dist/'
const catalogue = JSON.parse(readFileSync(directory + 'airlines.json'))
const rows = ['2019-12', '2021-11'].flatMap((month) =>
  readFileSync('data/routes-' + month + '.csv', 'utf8').trim().split('\n').slice(1),
)
const prefixes = new Set(rows.map((row) => row.split(',')[1]))
// Historical names, callsign aliases and carriers missing from the current catalogue.
// Leave uncertain identifiers as codes rather than guessing at an operator.
const names = {
  ABQ: 'Airblue',
  ACI: 'Aircalin',
  AFL: 'Aeroflot',
  AIJ: 'Interjet',
  AWC: 'Titan Airways',
  BGA: 'Airbus Transport International',
  BTK: 'Batik Air',
  CAW: 'Comair',
  CHB: 'West Air',
  CPA: 'Cathay Pacific',
  CQH: 'Spring Airlines',
  CQN: 'Chongqing Airlines',
  CRK: 'Hong Kong Airlines',
  CTN: 'Croatia Airlines',
  EDW: 'Edelweiss Air',
  EJU: 'easyJet Europe',
  EZS: 'easyJet Switzerland',
  FBU: 'French bee',
  FHM: 'Freebird Airlines Europe',
  FWI: 'Air Caraïbes',
  GOW: 'GoAir',
  HDA: 'Cathay Dragon',
  IAD: 'AirAsia India',
  IBK: 'Norwegian Air International',
  IBS: 'Iberia Express',
  ISR: 'Israir',
  ISS: 'Air Italy',
  JSA: 'Jetstar Asia',
  LDM: 'Laudamotion',
  LLM: 'Yamal Airlines',
  NAX: 'Norwegian Air Shuttle',
  RJA: 'Royal Jordanian',
  RNA: 'Nepal Airlines',
  RWZ: 'Red Wings',
  RZO: 'Azores Airlines',
  SAA: 'South African Airways',
  SDM: 'Rossiya Airlines',
  SFJ: 'StarFlyer',
  SGQ: 'SaudiGulf Airlines',
  SHT: 'British Airways Shuttle',
  SKX: 'SKY Airline Perú',
  SLK: 'SilkAir',
  SVR: 'Ural Airlines',
  TGG: 'Tigerair Australia',
  THD: 'Thai Smile',
  TPU: 'Avianca Peru',
  TTW: 'Tigerair Taiwan',
  VPE: 'Viva Air Perú',
  VTI: 'Vistara',
}
const aliases = { EJU: 'EZY', EZS: 'EZY', SHT: 'BAW' }
const airlines = {}
mkdirSync('public/carriers', { recursive: true })
for (const code of [...prefixes].sort()) {
  const item = catalogue.find(
    (a) => a.icao === (aliases[code] || code) && a.business_model !== 'cargo' && !a.name.includes('Cargo'),
  )
  const icon = directory + 'airlines/' + item?.slug + '/icon.svg'
  const hasIcon = existsSync(icon)
  if (hasIcon) copyFileSync(icon, 'public/carriers/' + code + '.svg')
  airlines[code] = { name: names[code] ?? item?.name ?? code, icon: hasIcon }
}
writeFileSync('data/carriers.json', JSON.stringify(airlines, null, 2) + '\n')
