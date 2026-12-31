### Security

- **Please update.** In earlier versions, a specially written address could reach the REST commands without the API key: read, change and delete notes, and run code, even with **Allow dangerous commands** off. By default only programs on your own computer could do this. If you set the bind address to `0.0.0.0` or another network address, any device on that network could. The key is now checked on the exact address that runs. Thanks to kta1kri for the report.
- If your server was open to a network, also regenerate your API key after the update.
- A client that has the API key can no longer get around the **Allow dangerous commands** and **Blocked commands** settings with a specially written request.

### Changed

- A flag that starts with `--` and that the Obsidian CLI does not know is now refused with an error. Before, the CLI ignored it. Write flags without the dashes, for example `total`.
