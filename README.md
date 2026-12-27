# ![RouteViaSim · Historical routes for flight simulation](docs/banner.png)

<p align="center">
  <strong>5,411 route combinations &nbsp; · &nbsp; 374 airports &nbsp; · &nbsp; December 2019 and November 2021</strong>
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> &nbsp; · &nbsp;
  <a href="#choose-a-flight">Choose a flight</a> &nbsp; · &nbsp;
  <a href="#simbrief">SimBrief</a> &nbsp; · &nbsp;
  <a href="#hosting">Hosting</a> &nbsp; · &nbsp;
  <a href="#data-and-credits">Data and credits</a>
</p>

Want to fly a British Airways A350-1000 but only have two hours? Try Heathrow to Madrid. The December 2019 archive includes four days of sightings on that pairing, with a typical tracked time of **1h 45m**.

**RouteViaSim** helps you find flights that real aircraft flew. Pick a departure airport, airline, aircraft or time window, then take the flight into SimBrief. The map and catalogue ship with the app, so browsing needs no API key or database.

![RouteViaSim showing British Airways BAW700W from Heathrow to Vienna, with aircraft filters and a SimBrief button](docs/explorer.png)

## Quick start

With Docker Compose installed, run this in the project directory.

```sh
docker compose up -d --build --wait
```

Open **[RouteViaSim on localhost](http://localhost:5188)**. The first build downloads the base images and packages. To stop the app, run `docker compose down`.

## Choose a flight

| Aircraft | ICAO | Routes | Example | Flight | Callsign | Typical duration |
| --- | --- | ---: | --- | --- | --- | ---: |
| A320ceo | `A320` | 4,369 | British Airways · Heathrow → Vienna | BA700 | `BAW700W` | 1h 44m |
| A320neo | `A20N` | 610 | Lufthansa · Heathrow → Frankfurt | LH907 | `DLH1U` | 1h 07m |
| A321LR | `A21N` | 20 | Aer Lingus · Dublin → Philadelphia | EI115 | `EIN11J` | 7h 24m |
| A330-300 GE | `A333` | 144 | Aer Lingus · Dublin → New York JFK | EI105 | `EIN105` | 6h 51m |
| Beluga XL (A330-743L) | `A337` | 7 | Airbus Transport International · Toulouse → Hamburg-Finkenwerder | — | `BGA113J` | 2h 10m |
| A350-900 | `A359` | 230 | Singapore Airlines · Singapore → Melbourne | SQ207 | `SIA207` | 6h 51m |
| A350-1000 | `A35K` | 31 | British Airways · Heathrow → Madrid | — | `BAW460M` | 1h 45m |

- **Explore** by airport name, city, ICAO or IATA code. Combine filters or choose **Random route** to pick from your results.
- **Aircraft** accepts names and ICAO codes. Try `A320N`, `A21N`, `A330-300GE` or `Beluga`.
- **Route details** shows the callsign, first and last tracking reports in UTC, and how often the combination appeared. Cards and **Copy flight** include a commercial flight number when available. On mobile, switch between **List** and **Map**.
- **Saved** keeps bookmarked routes in this browser for this site. Changing device, browser or site address gives you a separate list.

The A320ceo and neo have separate filters. The A350-900 includes the ULR variant because the archive doesn't distinguish it. **Featured** starts with a selection of routes and then ranks by days observed. **Most frequent** ranks by observation count.

## SimBrief

Choose **SimBrief** on the map or **Open in SimBrief** in the details. A new tab opens [SimBrief Dispatch](https://forum.navigraph.com/t/dispatch-redirect-guide/5299) with the aircraft, airports, airline prefix, callsign and commercial flight number when available. You may need to sign in.

Check the times before generating a plan. RouteViaSim uses the example's first tracking report for departure and the typical tracked duration for time en route. SimBrief supplies the planning date and routing. You decide when to generate the plan.

For the A330-300 GE, A321LR and Beluga XL, Dispatch links request the corresponding [iniBuilds airframe](https://forum.inibuilds.com/topic/24033-airbus-aircraft-simbrief-profiles-for-microsoft-flight-simulator-2024/) by [internal ID](https://forum.navigraph.com/t/directly-call-dispatch-url-and-set-specific-aircraft/7315). Check the selected profile and adjust it for your simulator. Shared profiles can change.

## Hosting

The container serves a static Vue app through unprivileged Nginx on port `8080`. Its health check requests the home page. No persistent volume is needed.

| Setting | How to configure it |
| --- | --- |
| Host port | Set `ROUTEVIASIM_PORT` in your shell or a local `.env` file. The default is `5188`. |
| Network access | Compose publishes on all host interfaces. To restrict access to this machine, use `127.0.0.1:5188:8080` in [compose.yaml](compose.yaml). |
| Public address | Serve the root path through an HTTPS reverse proxy. Preserve the public `Host` header and set `X-Forwarded-Proto` to `https` at the proxy. The app has no built-in authentication. |

### Published image

The [publish workflow](.github/workflows/publish-docker.yml) runs on pushes to `main` and can also be started manually on that branch. It tests the catalogue and checks the built container before pushing `latest` and `sha-<full commit SHA>` to GitHub Container Registry.

To run the prebuilt image without a checkout, sign in to GHCR if the package is private, then run the following command.

```sh
docker run -d --name routeviasim --restart unless-stopped -p 5188:8080 ghcr.io/patrickklaeren/routeviasim:latest
```

### Discord link preview

Share the public home page URL. Nginx includes the absolute page and [preview image](public/routeviasim.png) URLs in the initial HTML. Discord needs access to both without signing in. A localhost link only works on your own machine.

<details>
<summary>See an example Discord card</summary>

![Illustrative Discord embed with RouteViaSim's London to Helsinki map](docs/discord-preview.png)

</details>

## Development

Use Node.js 24. Start Vite with the following commands.

```sh
npm ci
npm run dev
```

Run the production build, unit tests and browser checks against the Docker deployment. Set `TEST_URL` to use a different deployment.

```sh
npm run build
npm test
npx playwright install chromium --only-shell
npm run test:e2e
```

With Chromium installed, `npm run brand` redraws the README banner and social image from the bundled map, airport coordinates and logo.

## Data and credits

Each entry represents one aircraft type, callsign prefix and airport pair in one direction, observed on at least three UTC dates. The archive covers December 2019, plus JetBlue A321LR and Airbus Beluga XL flights from November 2021. Of the 5,411 routes, 2,898 include a commercial flight number. The Beluga XL flights have ATC callsigns only.

The A330-300 engine is inferred from the airline's fleet. A321LR matches use published services and anonymous aircraft IDs. Beluga XL matches use Airbus callsign suffixes. See the [selection rules and supporting sources](data/README.md) for limitations.

**For simulation only.** The airline is inferred from the callsign and may differ from the actual operator on leased flights. Coverage varies, and inferred airports can be wrong. The map shows a great-circle connection. Tracking reports do not give the filed route or scheduled gate times.

| Source | Contribution |
| --- | --- |
| [OpenSky Network](https://doi.org/10.5281/zenodo.5815448) | Flight observations by Xavier Olive, Martin Strohmeier and Jannis Lübbe, filtered and aggregated under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [data notes and reproduction steps](data/README.md). |
| [OurAirports](https://ourairports.com/data/) | Airport details and coordinates from November 2021, with a historical correction for Berlin Schönefeld. |
| [Natural Earth](https://www.naturalearthdata.com/) | Public-domain map layers, simplified and bundled for offline use. |
| [Soaring Symbols](https://soaringsymbols.org/) | Carrier catalogue and icons with [historical overrides](data/airlines.mjs). Airline marks belong to their owners. Review the [licence and marks notice](public/soaring-symbols-license.txt) before public deployment. |

To refresh carrier names and icons, run `node data/airlines.mjs`. Some prefixes have only a code. When changing the archive period, update the CSV import, locations, carrier lookups, featured callsigns, date labels, artwork, metadata and tests together. For even sample sizes the duration calculation takes the upper middle observation.
