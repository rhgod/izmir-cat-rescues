const SERVERS = ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://maps.mail.ru/osm/tools/overpass']
/** Overpass servers are often busy, so try several in turn. */
export async function ask(query: string): Promise<unknown[]> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const server = SERVERS[attempt % SERVERS.length]
    try {
      const response = await fetch(`${server}/api/interpreter`, {
        method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'izmir-cat-rescues build script' },
      })
      if (response.ok) return (await response.json()).elements
      console.log(server, response.status)
    } catch (error) {
      console.log(server, String(error))
    }
    await new Promise((done) => setTimeout(done, 10_000))
  }
  throw new Error('No Overpass server answered')
}
