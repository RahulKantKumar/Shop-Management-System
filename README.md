# Dev Electricals

This app stores inventory and bills in a SQLite database served through its local
Node API. Runtime data is written to `data/shop.sqlite`; it is intentionally not
committed to git.

## Development

```sh
npm install
npm run dev
```

`npm run dev` starts both the API at `http://localhost:3001` and the Vite app
at `http://localhost:8080`.

## Production

```sh
npm run build
npm start
```

The production server provides both the generated frontend and the SQLite API.
Set `SQLITE_PATH` to place the database file somewhere other than
`data/shop.sqlite`, or `PORT` to change the server port.
