# Izmir Cat Rescues

Every time İzmir's fire brigade went out for a cat on this day in earlier years. Each cat appears on the map when its hour comes, and the sea and land follow the daylight in İzmir. The site itself is in Turkish (*İzmir'in kurtarılan kedileri*, "the rescued cats of İzmir").

## Run

Requires Node 24.

```sh
npm install
npm run dev
npm test
npm run build
```

## Data

`src/cats.json` holds one short row per rescue since June 2019. To refresh it:

```sh
node scripts/fetch-cats.ts
```

The deploy workflow does this every Monday, commits new rows and publishes the site again. The portal does not allow requests from other sites, so the page cannot read it live.

The script asks only for cat rows. The same tables also record suicides, deaths and injuries.

The map and the positions of neighbourhoods the municipality's list lacks come from OpenStreetMap and rarely change:

```sh
node scripts/fetch-map.ts
node scripts/build-map.ts
```

Sources:

- [Search and rescue records](https://acikveri.bizizmir.com/tr/dataset/izmir-itfaiyesi-aks112-arama-kurtarma-vakalari-mudahale-istatistigi) and neighbourhood offices, İzmir Metropolitan Municipality, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `src/map.json` and `scripts/positions.json`: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL

Not affiliated with the municipality or its fire brigade.

## Limitations

- A record is one call-out. It does not say how many cats there were or what happened to them.
- In the 2024 file, days 1 to 12 of January, February and March have day and month swapped. `fixSwappedDates` puts them back using the order of the file.
- Records that mark a death or an injury count in the totals but are not shown on the map or in the day's log.
- A cat stands near its neighbourhood's office, not at the address, and cats that would overlap are pushed apart.
- A few records, mostly in industrial zones, have no known position.
- Sunrise and sunset are calculated to within a few minutes.
