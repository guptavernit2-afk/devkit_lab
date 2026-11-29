# Contributing to Devkit Lab

Use Node.js 22 or later and run `npm test` from a source checkout. Run
`npm run test:package` for changes to packaging or the executable. When
changing how the checker reads a setting, add a small regression fixture
that represents the actual app workflow.

When opening an issue or pull request, include the command, exit code, and
expected result. Use dummy settings in examples. Keep real configuration,
credentials, and internal URLs out of reports, logs, issues, and commits.
