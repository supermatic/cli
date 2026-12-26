# Supermatic CLI

Supermatic lets you shell out to remote machines. Whether you need to run untrusted code, scale parts of your app independently, or use tools outside your app's runtime, Supermatic handles the infrastructure so you don't have to.

Use this CLI to manage your Supermatic projects.

## Getting started

> [!NOTE]
> Before using the CLI, you need a Supermatic account. Sign up at [supermatic.io](https://supermatic.io).

Install the CLI:

```sh
npm install -g @supermatic/cli
```

The `supermatic` command is now installed and you can sign in:

```sh
supermatic signin
```

Follow the instructions and verify that you've signed in successfully:

```sh
supermatic whoami
```

## Usage

Run `supermatic help` to get a list of available commands and options. Some common use cases are listed below.

### Create a new project

To create a new project, head to an existing repository or create a new directory, and run:

```sh
supermatic project create my-project-name
```

This will create a new project and write the project's configuration file to `./supermatic.json`. Depending on your project, you likely want to edit the default options in this file. For example, one common use case is to use Supermatic to run untrusted code, in which case you want to set `command_concurrency` to `1`.

We strongly recommend committing the `supermatic.json` file to version control.

### Deploy a project

After you've created a new project, you need to deploy it. This is as easy as:

```sh
supermatic deploy
```

If you need to make changes to your project configuration, just edit `supermatic.json` and run `supermatic deploy` again.

#### Using a custom Docker image

You can customize your Supermatic runtime by bringing your own `Dockerfile`. Here's an example of adding FFmpeg:

```Dockerfile
FROM supermatic/debian:0.1-trixie

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*
```

Note that you have to base it on one of Supermatic's prebuilt images.

When you have created a `Dockerfile`, replace the `image` option with a `build` option in `supermatic.json`:

```json
"build": {
  "context": "."
}
```

Now you can run `supermatic deploy --build`.

### Execute commands

Execute a command in a Supermatic session with `supermatic exec`:

```sh
supermatic exec echo hello world
```
