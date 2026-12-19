# Hamgholle | هم‌قله

[فارسی](README.md) | **English**

Hamgholle is a Persian, right-to-left web app for invite-only study groups. Members log their study time and private notes, and can separately share an experience or a resource in the hangout. A daily goal, study streak, ascent path, teams, card review, and weekly challenges are available to track progress.

## Quick start

To try it with sample data, open the [live preview](https://mohammadhosseindargahi.github.io/hamgholle/) in your browser and pick **فارسی** or **English** at the top of the page. The Persian option opens the interactive offline demo (its interface is in Persian), published with GitHub Pages — it needs no server. You can also download the offline file [Hamgholle-Demo.html](Hamgholle-Demo.html) and open it directly in a browser (on GitHub, links to HTML files show the source code; a page only runs from the live preview or the downloaded file). Open the [Persian guide](START-HERE.html) on your computer after downloading the full repository.

On Windows, `Start-Windows.cmd`, and on Mac or Linux, `Start-Mac-Linux.command` run the launcher. If Node.js 24 is already installed, you can run the command below from the project root:

```sh
node launch.mjs
```

| Option | Use | Storage |
|---|---|---|
| 1 | Online test with a temporary Cloudflare link, for as long as your computer stays on | Local |
| 2 | Publish the group login site in your Cloudflare account with Workers and Durable Objects | Cloud SQLite |
| 3 | Use it on this device at http://127.0.0.1:3000 | Local |

Options 1 and 2 make the login page available on the internet. Only give each member their own personal invite code. Local accounts and reports are not transferred to the cloud version. Scheduled device notifications are disabled in the simple launcher.

## Development

- `hamgholle/src` and `hamgholle/public` contain the React source and the app's assets.
- `hamgholle/dist` is the prebuilt version used by the launcher and the Worker. Rebuild it after changing the interface.
- `hamgholle/server.js` and `hamgholle/model.js` implement the Node.js server and the SQLite logic.
- `cloud/` contains the Cloudflare-compatible version. Check server-logic changes on both paths.
- The [rules and technical details](hamgholle/README.md), [Docker installation](hamgholle/START-HERE.fa.md), and [initial idea review](hamgholle/REVIEW.fa.md) are documented separately (in Persian).

Run with Node.js 24 from the project root:

```sh
cd hamgholle
npm ci
npm run build
npm test
```

For browser tests, set the installed Chromium in the `BROWSER` environment variable and run `npm run test:browser`. The default location is `/usr/bin/chromium`.

## Privacy

Take a secure backup of your user-data folder. Do not commit personal information, real environment settings, invite codes, or generated files in `private/` and `local-data/` to Git. Uploading the repository to GitHub does not by itself start your group server.
