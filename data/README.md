# Historical airport pairs for flight simulation

Filter `aircraft_icao` and `callsign_prefix` in [December 2019](routes-2019-12.csv) or [November 2021](routes-2021-11.csv). Each row represents one direction. The 2021 supplement covers only JetBlue's London A321LR services and Airbus Transport International's Beluga XL. Counts apply to the source month for that route. Higher `distinct_days` indicates stronger evidence of repeated use.

The example ATC callsign and commercial flight number can differ. For example, the Dublin to Philadelphia service EI115 uses EIN11J. A blank `example_flight` means there is no supported commercial number for the chosen example. Keep the callsign as supplied, including suffix letters.

## Reproduce the list

With Node.js 24, run these commands from the data directory.

    node extract-routes.mjs 2019-12 check-2019-12.csv
    node extract-routes.mjs 2021-11 check-2021-11.csv

These stream about 233 MB and 212 MB respectively from Zenodo. Compare the results with the bundled files. With no arguments the extractor still writes December 2019 to `routes.csv`. For offline processing, replace the month argument with the path of the corresponding downloaded `.csv.gz` file. No API key or extra packages are needed.

When adding a new month, check its aircraft evidence, airport codes and duplicate route IDs before combining files. A saved route uses the aircraft code, prefix, origin and destination as its identifier.

## Selection

The extractor requires a callsign starting with three letters and a digit, both reports in the same UTC month, and endpoints within 10 km of the respective inferred airports. Repeated aircraft and first-seen timestamps count once within a group. Each group must appear on at least three first-seen UTC dates.

Tracks must last at least 15 minutes. Maximum durations are 9 hours for A320 and A20N, 11 hours for A21N, 6 hours for A337 and 20 hours 30 minutes for A333, A359 and A35K. To reduce the risk of combining multiple legs, the four added types also have a limit of one hour plus great-circle distance at 300 knots. The extractor drops suspected stopovers on Citilink Perth–Kuala Lumpur and Air India Delhi–Dubai. See the 2019 service announcements for [Denpasar](https://www.idnfinancials.com/archive/30005/citilink-launches-denpasar-perth-and-denpasar-kuala-lumpur-routes) and [Indore](https://timesofindia.indiatimes.com/city/indore/first-flight-from-indore-to-dubai-on-july-15/articleshow/69838996.cms).

The example comes from the most frequent callsign with a numbered observation within that distance-based limit. If none qualifies, the extractor uses the first observation of the most frequent callsign. The example times come from one tracking record. Typical minutes uses the rounded upper middle duration of the whole group.

### Aircraft evidence

The [variant rules](variants.mjs) apply only to the specified month. The source is anonymised. These matches cannot confirm the physical aircraft or engines for an individual flight.

- **A320ceo, A320neo and A350.** Use the reported A320, A20N, A359 and A35K type codes. The archive cannot separate the A350-900ULR from other A359s.
- **A330-300 GE.** Restrict reported A333 observations to December 2019 prefixes with GE-powered A330-300 fleets. The [EASA type certificate](https://www.easa.europa.eu/en/downloads/7518/en#page=38) identifies GE CF6 engines on the -301, -302 and -303. See [fleet and engine records](https://www.airlinefleet.info/images/prodlist/a330/zzb-a330-comp.pdf) and the dated histories for [China Airlines](https://flyteam.jp/airline/china-airlines/aircrafts?filtercode=a330-300&filtertype=model), [Aer Lingus](https://flyteam.jp/airline/aer-lingus/aircrafts?filtercode=a330-300&filtertype=model), [EVA Air](https://flyteam.jp/airline/eva-airways/aircrafts?filtercode=a330-300&filtertype=model), [Finnair](https://flyteam.jp/airline/finnair/aircrafts?filtercode=a330-300&filtertype=model), [Iberia](https://flyteam.jp/airline/iberia/aircrafts?filtercode=a330-300&filtertype=model), [KLM](https://flyteam.jp/airline/klm/aircrafts?filtercode=a330-300&filtertype=model), [Qantas](https://flyteam.jp/airline/qantas/aircrafts/current?filtercode=a330-300&filtertype=model) and [Qatar Airways](https://flyteam.jp/airline/qatar-airways/aircrafts?filtercode=a330-300&filtertype=model).
- **A321LR.** For blank or A21N type codes, require an anonymous aircraft ID seen repeatedly on documented transatlantic LR services, a matching month, airport pair, direction and callsign, and no conflicting commercial number. Use the corresponding published number if missing. The IDs cover three Aer Lingus, four TAP and three JetBlue aircraft. See the service references below.
- **Beluga XL (A330-743L).** November 2021 BGA flights with callsigns ending in I or J have blank type codes. Infer A337 from the [Airbus fleet](https://planefinder.net/data/airline/BGA/fleet) and documented examples of [the I suffix](https://www.jetphotos.com/photo/9925071) and [the J suffix](https://www.airnavradar.com/data/registration/F-GXLJ/2989817184). Exclude the A300 Beluga ST (A3ST). These flights have no separate commercial number in the file.

| A321LR operator | Supporting sources |
| --- | --- |
| Aer Lingus | [Winter operations](https://www.forsa.ie/crew-ratios-to-be-trialled/), [Philadelphia](https://www.phl.org/drupalbin/media/aer_lingus_pressrelease.pdf), [Newark](https://londonairtravel.com/2015/10/21/aer-lingus-los-angeles-newark-hartford/), [Shannon–Boston](https://www.irishexaminer.com/news/arid-30934005.html) and [Heathrow](https://travelingformiles.com/aer-lingus-schedules-first-short-haul-flights-with-lie-flat-business-class/) |
| TAP Air Portugal | [Porto–Newark](https://news.cision.com/pt/tap-portugal/r/airbus-a321-lr-da-tap-atravessa-o-oceano-atlantico-e-aproxima-o-porto-as-americas%2Cc636951478690000000), [TP212 return callsign](https://planefinder.net/data/flight/TP212), [Washington Dulles](https://travelingformiles.com/tap-air-portugal-will-fly-its-a321-lr-to-washington-d-c/), [Tel Aviv](https://onemileatatime.com/tap-a321lr-porto-newark/) and [Lisbon–Porto](https://kiosquedaaviacao.pt/a321lr-da-tap-vai-realizar-voos-na-ponte-aerea/) |
| JetBlue | [JFK–Heathrow and JFK–Gatwick schedules and equipment](https://news.jetblue.com/latest-news/press-release-details/2021/JetBlue-Set-to-Bring-Transatlantic-Travelers-Low-Fares-New-Choices-and-Incredible-Service-as-It-Lands-at-Both-London-Heathrow-and-London-Gatwick-05-19-2021/default.aspx) |

For simulation only. Prefixes may reflect a wet lease. Coverage gaps, nearby airports, equipment changes, diversions and missed stops can still cause errors. Tracking times differ from gate times. The airport pairs do not specify filed flight plans.

## Sources and changes

Flight data derived by filtering and aggregating Xavier Olive, Martin Strohmeier and Jannis Lübbe, [Crowdsourced air traffic data from The OpenSky Network 2020](https://doi.org/10.5281/zenodo.5815448). Source and derived CSVs licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original files are `flightlist_20191201_20191231.csv.gz` and `flightlist_20211101_20211130.csv.gz`. Variant classifications and supplemental flight numbers are described above.

Airport lookup derived from [OurAirports](https://ourairports.com/data/) public domain airport data (snapshot `1343866e17b3e6fbce86203d74ec41edbd388d38`, November 2021). The lookup includes medium and large airports with scheduled service and an IATA code, plus Berlin Tegel, Hamburg-Finkenwerder and Hawarden. Each key maps to the snapshot IATA code, latitude and longitude. The extractor uses only the coordinates and ICAO codes.
