---
name: in-a-world
description: Films a git repo as a 25-second movie trailer (MP4 with sound) made only of its true facts. Use when someone wants a funny video, trailer or launch joke about their repo, or celebrates a release or a repo birthday.
---

# In a World

1. **Read the script first.** In the repo, run `npx in-a-world --script`, then again with `--genre horror` and `--genre nature`. Show the person the funniest one in full, with its genre. Done when they have picked a genre, or told you to choose.
2. **Settle privacy.** Ask whether the repo is private or belongs to an employer. If so, or if you can't tell, add `--discreet`: it leaves out the repo name, file names and commit. The numbers still show.
3. **Film it.** `npx in-a-world --genre GENRE --seed N --out trailer.mp4`, with the seed whose script they liked. It needs ffmpeg and Chrome, Edge or Chromium. If it says one is missing, ask before installing.
4. **Hand it over.** Give the file path and the printed list of every word on screen, so they can read it before they post it. Posting is theirs to do.

If a line is wrong, the git command beside it in `--script` shows where the number came from. Report the mismatch rather than editing the film's words: every line must stay true.
