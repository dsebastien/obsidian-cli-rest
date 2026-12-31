### Security

- **Please update.** In earlier versions, a specially written address could reach the REST commands without the API key: read, change and delete notes, and run code if you allowed dangerous commands. By default only programs on your own computer could do this. If you set the bind address to `0.0.0.0`, any device on your network could. The key is now checked on the exact address that runs. Thanks to kta1kri for the report.
- A client that has the API key can no longer get around the **Allow dangerous commands** and **Blocked commands** settings with a specially written command name.
