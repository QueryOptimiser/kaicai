# 开彩成绩

Singapore TOTO and 4D results in Simplified Chinese, in large text. A small project for my dad, who wanted the results without the ads.

- No ads, no tracking, no login. It doesn't sell tickets, predict numbers or suggest any.
- Installs on an Android phone from Chrome ("Add to Home screen"). Offline, it shows the last results it saved.
- 我的号码: save the numbers you usually buy, and each draw is checked automatically. They stay in the phone's browser storage.

This is not an official app. Always check a winning ticket with Singapore Pools.

## Where the results come from

A GitHub Actions job reads the public result files on the [Singapore Pools website](https://www.singaporepools.com.sg/ch/product/Pages/toto_results.aspx) every evening after the 6.30pm draw, saves them in `public/data/results.json`, and publishes the app when something has changed. GitHub's timer can run late.

A draw is only accepted when all its numbers are there and valid. If the website can't be reached or its layout changes, the job fails, the old results stay, and the app says that the new results haven't arrived.

## Number checking

4D matches the exact number only. TOTO covers ordinary 6-number entries, not System entries.

## Working on it

```
npm install
npm run fetch     # gets the latest results
npm test
npm run check     # builds, then tests the layout at phone size (needs Microsoft Edge)
npm run preview   # opens the built app on this computer
```

Pushing to `main` runs the tests and publishes to GitHub Pages.
