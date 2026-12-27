// The CC BY archive has no engine field and often omits the type for newer
// aircraft. Keep these inferences specific to the source month. See README.md.
const geFleets = new Set(['CAL', 'EIN', 'EVA', 'FIN', 'IBE', 'KLM', 'QFA', 'QTR'])

// Anonymous IDs recurring on the documented transatlantic LR services. This
// additional check matters on routes also flown by other, untyped aircraft.
const lrAircraft = new Set([
  // Aer Lingus, December 2019
  'f7de16c6-cbb9-401c-aad0-17653063a686',
  '4aff2bd2-f2be-4445-88b4-45c798303426',
  '25d2e858-a6d5-4d7d-9da4-a20e0993810c',
  // TAP, December 2019
  '7e625063-1c32-48fb-af59-a422d8032c61',
  '23269a9a-d863-4c7d-9d34-d525c04bb0b5',
  'eb12866a-d2f7-4a83-9d33-1eb5ac12905a',
  'f0e36172-9417-4a83-94b3-df44ca96d8dc',
  // JetBlue, November 2021
  '8a19aba2-9413-446f-adf8-5ab3e362cbf7',
  'aacaac83-720d-41e5-8e64-a1cd04daa1f0',
  'eef50519-0089-4847-84c6-6884f561a6a4',
])

// Published A321LR services, keyed by month, *direction* and observed ATC call.
// Do not treat arbitrary A21N sightings (or other flights on these routes) as LRs.
const longRange = new Map([
  ['2019-12 EIDW KPHL EIN11J', 'EI115'],
  ['2019-12 KPHL EIDW EIN11K', 'EI114'],
  ['2019-12 EIDW KEWR EIN10M', 'EI101'],
  ['2019-12 KEWR EIDW EIN1TC', 'EI100'],
  ['2019-12 EINN KBOS EIN1AC', 'EI135'],
  ['2019-12 KBOS EINN EIN1HL', 'EI134'],
  ['2019-12 EIDW EGLL EIN154', 'EI154'],
  ['2019-12 EGLL EIDW EIN15N', 'EI155'],
  ['2019-12 LPPR KEWR TAP213B', 'TP213'],
  ['2019-12 KEWR LPPR TAP212G', 'TP212'],
  ['2019-12 LPPT KIAD TAP231', 'TP231'],
  ['2019-12 KIAD LPPT TAP232A', 'TP232'],
  ['2019-12 LPPT LLBG TAP1603', 'TP1603'],
  ['2019-12 LLBG LPPT TAP1604', 'TP1604'],
  ['2019-12 LPPT LPPR TAP2474', 'TP2474'],
  ['2019-12 LPPR LPPT TAP2475', 'TP2475'],
  ['2021-11 KJFK EGLL JBU7', 'B67'],
  ['2021-11 EGLL KJFK JBU20', 'B620'],
  ['2021-11 KJFK EGKK JBU43', 'B643'],
  ['2021-11 EGKK KJFK JBU44', 'B644'],
])

export function identify(month, type, call, from, to, number, uid) {
  if ((!type || type === 'A21N') && lrAircraft.has(uid)) {
    const flight = longRange.get([month, from, to, call].join(' '))
    if (flight && (!number || number === flight)) return { model: 'A21N', flight }
  }
  if (month === '2021-11') {
    // Only the BGA calls ending in I or J correspond to the XLs in this file.
    // In particular, never relabel the original A300 Beluga (A3ST).
    if ((!type || type === 'A337') && /^BGA\d{3}[IJ]$/.test(call)) return { model: 'A337', flight: '' }
    return
  }
  // Apparent joined legs where tracking missed a stop in Bali or Indore.
  if (month === '2019-12' && type === 'A20N') {
    if (call.startsWith('CTV') && from === 'YPPH' && to === 'WMKK') return
    if (call.startsWith('AIC') && [from, to].sort().join('-') === 'OMDB-VIDP') return
  }
  const ge = month === '2019-12' && type === 'A333' && geFleets.has(call.slice(0, 3))
  if (ge || ['A320', 'A20N', 'A359', 'A35K'].includes(type)) {
    return { model: type, flight: /^[A-Z0-9]{2}\d{1,4}$/.test(number) ? number : '' }
  }
}
