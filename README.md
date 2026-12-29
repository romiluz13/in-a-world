# In a World

**Your repo, as a movie trailer. Every line is true.**

```sh
npx in-a-world
```

Run it inside any git repo. About half a minute later you have a trailer with 3D titles and its own score, written from your commits, your TODOs and that one file nobody wants to open.

From a clone of this project instead: `npm ci`, then `node bin/in-a-world.mjs path/to/your/repo`. `npm test` films a few small repos, so it needs ffmpeg and a browser too.

[Watch three trailers and try your repo's name](https://romiluz13.github.io/in-a-world/).

| Blockbuster | Horror | Nature |
|---|---|---|
| ![HTMX in steel letters over a burning sky](docs/blockbuster.jpg) | ![KILO in red letters in torchlight](docs/horror.jpg) | ![The words This colony standing in tall grass at sunset](docs/nature.jpg) |

This is the real script for [kilo](https://github.com/antirez/kilo), read at commit `323d93b`, with the git command behind each line:

```text
$ npx in-a-world --genre horror --seed 2 --script

  Do not watch this in production

  Something was committed / in 2016                          git log --format=%ad
  7 authors / went in                                        git shortlog -sn --no-merges HEAD
  kilo.c / They changed it 12 times / It keeps coming back   git log --no-merges --follow --diff-filter=M --format=%h -- kilo.c
  1,644 days of silence / Then, a commit                     git log --format=%ad
  Do not scroll / to the bottom / of kilo.c                  git show HEAD:kilo.c | wc -l

  kilo

  Still no tests                                             git ls-files

  Already on master
```

## Small repos are funnier

Three commits and no tests is a script, not a problem. Every fact has a line for zero, for one and for far too many.

```text
  There is one commit / It came from somewhere
  Not a single TODO / It was all done / or never written down
  Tests sold separately
```

## Before you post it

- **Read the words.** After filming, it prints every word that is on screen.
- **People stay out of it.** No author names, no code and no commit messages. The title is your folder's name, so check that one yourself. Jokes are about the code and its history.
- **`--discreet`** also leaves out the repo name, file names and commit. Use it for work repos.
- **It stays on your computer.** No AI model, no account, no upload. The same repo and `--seed` give the same script.

## Options

| | |
|---|---|
| `--genre blockbuster` | or `horror`, or `nature` |
| `--seed 3` | another cut of the same repo |
| `--script` | read the script, film nothing |
| `--json` | the script, facts and git commands as data |
| `--discreet` | no repo name, file names or commit |
| `--out film.mp4` | where the film goes |
| `--width 1920` | 320 to 1920, default 1280 |

You need Node 22.12 or newer, [ffmpeg](https://ffmpeg.org), and Chrome, Edge or Chromium. If one is missing, it tells you which.

## How it works

It reads facts with plain git commands, picks the most dramatic ones, and fills lines written by hand. A Three.js stage draws each frame in your own browser, hidden, and ffmpeg joins them with a score made from sine waves and noise. The frames are drawn one by one, so a slow computer makes the same film, only later.

On an Apple M3 Pro, films of 26 to 29 seconds took 19 to 29 seconds to make when nothing else heavy was running. Tested on macOS only so far.

A shallow clone has no real history, so it says so and uses only the facts that are left. Generated files, lockfiles and vendored code don't count. A line that can't be proved stays out: if a repo has a FIXME, the film won't say it has nothing left to do. The film draws Latin letters only, so a name in another script stays off the screen.

## Others worth knowing

[brag](https://github.com/latent-spaces/brag) has your agent make a launch video. [repo-trailer](https://github.com/Rahulbeniwal26119/repo-trailer) makes serious trailers with facts checked against git. [repo-reel](https://github.com/saiyam1814/repo-reel) makes a vertical promo. [gitcredits](https://github.com/Higangssh/gitcredits) rolls the end credits. This one is for the laugh.

## For agents

[SKILL.md](SKILL.md) tells a coding agent when to offer a trailer and what to check with you first.

MIT licensed. The fonts are under the SIL Open Font License, with their licences in [`stage/fonts`](stage/fonts). Not affiliated with any film, studio or project shown here.
