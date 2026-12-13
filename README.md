# Water-Tracker

**Version α1 (alpha 1)**

A simple, mobile-first water tracking web app. It is plain HTML, CSS and JavaScript with no build step, so it runs directly on GitHub Pages.

## Features

- **Today:** a progress ring against your daily goal, in fluid ounces.
- **Add a drink:** log any drink with a title and an amount in fl oz.
- **Remove a drink:** press the × twice (double-click or double-tap) to remove a log entry.
- **Daily goal:** tap "Goal" to set it (16–200 oz).
- **Reminder:** while the page is open, a banner reminds you to drink if it's been 60 minutes since your last drink and you're under your goal.
- **History:** the last 7 days as a bar chart, with daily average, goals met and streak.
- **Dark mode:** on by default; switch with the moon/sun button in the bottom menu.

All data is stored in your browser (`localStorage`) and never leaves your device.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

To publish: in the repository's **Settings → Pages**, set the source to the `main` branch, root folder.
