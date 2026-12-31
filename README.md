# Izmir Cat Rescues

A pixel-art İzmir where fire trucks drive to the cats that were rescued on this day in earlier years. Tap the map to leave a cat somewhere and a truck comes for that one too, or raise the ladder yourself in the small game. The light follows the hour in İzmir. The site itself is in Turkish (*İzmir'in kurtarılan kedileri*, "the rescued cats of İzmir").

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
node scripts/fetch-map.ts    # coastline, border, neighbourhood names
node scripts/build-map.ts
node scripts/fetch-roads.ts  # roads and fire stations
node scripts/build-routes.ts # quickest way from the nearest station to every neighbourhood
```

Sources:

- [Search and rescue records](https://acikveri.bizizmir.com/tr/dataset/izmir-itfaiyesi-aks112-arama-kurtarma-vakalari-mudahale-istatistigi) and neighbourhood offices, İzmir Metropolitan Municipality, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- `src/map.json`, `src/roads.json` and `scripts/positions.json`: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL

Not affiliated with the municipality or its fire brigade.

## Limitations

- A record is one call-out. It does not say how many cats there were or what happened to them.
- In the 2024 file, days 1 to 12 of January, February and March have day and month swapped. `fixSwappedDates` puts them back using the order of the file.
- Records that mark a death or an injury count in the totals but are not shown on the map or in the day's log.
- A cat waits near its neighbourhood's office, not at the address. The date, hour, neighbourhood and arrival time are real. Names, colours and trees are invented.
- The records do not say which station answered, so the truck comes from the nearest one by road. OpenStreetMap has 20 municipal stations. Districts without one there get a station near the middle of their rescues, so those 13 are approximate.
- Trucks ignore one-way streets.
- A few records, mostly in industrial zones, have no known position.
- Sunrise and sunset are calculated to within a few minutes.
