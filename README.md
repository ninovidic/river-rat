# River Rat

![A rat in a green hat peeking over a royal flush of glowing cards](cover.png)

**[Play it in your browser](https://ninovidic.github.io/river-rat/)**. It's free, and there's nothing to install and no account to make.

Ultimate Texas Hold'em, but the rat cheats. You are a rat climbing a casino, five floors up, and every table is run by an animal with its own nasty house rule. Bet, raise 4X, 2X or 1X, and break the dealer's bankroll before your chips run out. Between tables you pick up charms, tricks and card buffs that stack, until one lucky card does something ridiculous. The House Cat is waiting at the top.

- Works on phones and computers.
- Your progress is kept in your own browser, so clearing the browser's data clears it too.
- Just for fun, no real money.

## If you want to look under the hood

It's plain HTML, CSS and JavaScript with no build step: download it and open `index.html`. The rules are in `js/game.js`, and the dealers, charms, tricks and buffs are in `js/content.js`. All the art and sound is made by code.

The tests run with Node. `node test/rules.js 0.3` checks the poker odds against the real game, `node test/bets.js` checks the betting, and `node test/play.js` plays the game by clicking it (this one needs Playwright).

The fonts are Jersey 10 and Jersey 20 by Sarah Cadigan-Fried, under the [SIL Open Font License](css/OFL.txt).
