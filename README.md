# Return

Return displays the latest tracker routes stored in MongoDB. The public API returns only the map's route fields, not internal trackers or snapshot history.

## Local development

From the project directory, with Docker running:

```sh
docker compose --env-file /dev/null up --build -d --wait
```

Open [the map](http://127.0.0.1:2224/) or [the open call](http://127.0.0.1:2224/opencall/). Satellite tiles require an internet connection. The app is accessible only on localhost, and MongoDB has no published port.

Stop with `docker compose --env-file /dev/null stop`. The database volume is retained.

## Restore tracker data

Put a private MongoDB 8.0 export at `backups/return.archive.gz`. This directory is excluded from Git and Docker builds. Start the stack and run the following against an empty database:

```sh
docker compose --env-file /dev/null exec -T mongo \
  mongorestore --stopOnError --gzip --archive --nsInclude='return.*' < backups/return.archive.gz
docker compose --env-file /dev/null exec -T mongo \
  mongosh --quiet --norc return --eval 'db.returns.countDocuments({})'
```

## Deployment

On a server with Docker Compose and OpenSSL, put the private archive at `backups/return.archive.gz` and run `bash deploy.sh` from the checkout. The script generates private MongoDB credentials on first run, imports the archive only if the tracker collection is empty, and starts the app with a read-only database account. Keep `deploy-secrets/` with the server's database volume; it is not tracked by Git.

Point a TLS reverse proxy at `127.0.0.1:2224`. The web app still publishes only on loopback; MongoDB is not exposed.

## Tracker collection

Compose does not poll trackers or start Telegram. To run the collector explicitly, use `ENABLE_TRACKER_COLLECTION=1 npm run collect` with `MONGODB_URI`, `BOT_TOKEN`, and `CHAT_ID` set in the environment or in a private `.env` file. Live trackers also require `PAJ_TOKEN`. The `/locations` command works only in the configured chat.

## Optional tile utility

`npm ci` followed by `npm run tiles` runs the separate tile-download utility. It requires Python 3 with OpenCV for image stitching and is not part of the web deployment.
