# Data Sources

All production data is fetched directly by the standalone app over HTTPS. The manifest permits exactly these origins: `api.open-meteo.com`, `air-quality-api.open-meteo.com`, `api.tfl.gov.uk`, `content.guardianapis.com`, and `api.postcodes.io`.

## Weather

Open-Meteo Forecast supplies current temperature, apparent temperature, weather code, precipitation, wind, gusts, daily range, hourly temperature/weather/rain probability, sunrise/sunset, and UV for the active coordinates. Debrief requests a bounded 12-hour hourly window and derives a three-hour outlook plus the next likely rain within six hours. The source supports Celsius or Fahrenheit through the Personalization panel.

The weather adapter uses only documented Forecast API fields: <https://open-meteo.com/en/docs>.

## Travel

The TfL Unified API supplies all current services in `tube,overground,dlr,elizabeth-line,tram`. Debrief retains every affected service, omits routine Good Service rows, and scrolls through the complete affected list inside one Travel card.

## Air quality and pollen

Open-Meteo Air Quality supplies European AQI, PM2.5, PM10, and seasonal pollen values. Its European air-quality forecast is based on CAMS data. Pollen may be absent outside supported seasons or regions without invalidating AQI.

## News

The Guardian Open Platform content endpoint supplies five current headlines through its documented public `test` key. The companion panel can focus the section on UK/world, UK, world, technology, business, or science. `VITE_DEBRIEF_NEWS_API_URL` is a development/test override only; production always uses the fixed whitelisted Guardian endpoint. Never place a private key in a Vite variable.

## Location labels

Postcodes.io reverse-geocodes live UK coordinates into a compact ward/region label. If naming fails, coordinate-based weather and air quality still refresh and the app uses `Current area`.

## Attribution

- Weather: Open-Meteo.
- Air quality and pollen: CAMS via Open-Meteo.
- Travel: Transport for London Open Data.
- UK reverse geocoding: Postcodes.io.
- News: Guardian Open Platform.

Review provider terms before public or commercial distribution.
