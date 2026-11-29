# API and worker compatibility pilots

These regression fixtures use selected settings from two real projects.
They use dummy values throughout. The checker was run against these file
contracts without starting either app or connecting to its services.

## FastAPI deployment

The [FastAPI full-stack configuration source](https://github.com/fastapi/full-stack-fastapi-template/blob/f8c6c147b12bb1c4d3253cc1b06f8b5ef81b10dd/backend/app/core/config.py)
rejects unchanged default deployment secrets. Before the pilot, both values
passed the checker because the keys were present and nonblank. The policy now
blocks the known default with `disallowed` and reports only the affected keys.

```sh
node bin/devkit.js check --root examples/pilots/fastapi --config policy.json --env placeholder.env --explain on
```

Expected exit 1 for two blocked choices. Use `replaced.env` to see exit 0.
This pilot checks separate settings. It does not analyze passwords embedded
inside another setting such as a database URL.

## Paperless background worker

[Paperless-ngx's configuration guide](https://github.com/paperless-ngx/paperless-ngx/blob/1dc797e9bee608e5b26890676b92f491134739b8/docs/configuration.md)
documents the Redis broker used for background tasks and the worker count.
Previously a broker URI with credentials and no host passed an ordinary
presence check. The pilot uses the `redis-url` rule and a positive worker-count
policy.

```sh
node bin/devkit.js check --root examples/pilots/paperless --config policy.json --env broken.env --explain on
```

Expected exit 1 for the malformed URI. Use `ready.env` to see exit 0. The
accepted URI can contain dummy credentials. The checker neither displays them
nor attempts to connect to the broker.

Both failing and corrected variants run in the normal test suite.
