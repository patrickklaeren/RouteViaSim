# Historical airport pairs for flight simulation

Open routes-2019-12.csv and filter aircraft_icao and callsign_prefix. Each row represents one direction. Higher distinct_days indicates stronger evidence of repeated use. The example is a common ATC callsign for that combination, which can differ from the commercial flight number. Counts cover all matching callsigns in the group. The prefix suggests an airline but cannot confirm the operator under a wet lease. These are inferred airport pairs, not confirmed schedules or filed flight plans.

## Reproduce the list

With Node.js 24, open a terminal in the data directory and run

    node extract-routes.mjs

This streams the December 2019 file (233 MB compressed) and writes routes.csv. Compare this with routes-2019-12.csv before replacing the bundled file. The example UTC start and end are from one observation of the example callsign. Typical minutes uses the rounded upper middle observation for the full group. No API key or extra packages are needed. To process another monthly file downloaded from the same anonymised release, supply its local path and choose a new output filename.

    node extract-routes.mjs flightlist_20190701_20190731.csv.gz routes-2019-07.csv

## Selection

The extractor keeps A320, A359 and A35K. A20N is excluded. The anonymised source does not allow a separate registration lookup for the A350-900ULR. Callsigns must start with three letters and a digit. The first and last reports must be in the same UTC month and within 10 km of the respective inferred airports. Observed durations must fall between 15 minutes and 9 hours for the A320 or 20 hours 30 minutes for the A350. Repeated aircraft and first-seen timestamps count once within a group. Each group must have observations on at least three different first-seen UTC dates. These are screening choices. Sparse coverage, missing type codes, airport changes and infrequent services can cause omissions. Nearby airports, equipment errors, diversions and non-revenue flights can still give false matches.

## Sources and changes

Flight data derived by filtering and aggregating Xavier Olive, Martin Strohmeier and Jannis Lübbe, Crowdsourced air traffic data from The OpenSky Network 2020 [CC-BY], https://doi.org/10.5281/zenodo.5815448. Source and derived CSV licensed under CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. The original file is flightlist_20191201_20191231.csv.gz.

Airport lookup derived from OurAirports public domain airport data, https://ourairports.com/data/ (snapshot 1343866e17b3e6fbce86203d74ec41edbd388d38, November 2021). The lookup includes medium and large airports with scheduled service and an IATA code, plus Berlin Tegel. Each key maps to the snapshot IATA code, latitude and longitude. The extractor uses only the coordinates and ICAO codes.
