const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const GENRE = { blockbuster: 'Blockbuster', horror: 'Horror', nature: 'Nature documentary' };

const film = (f, ready) => `<li class="film">
${ready(f.file) ? `<video controls playsinline preload="none" poster="stills/${esc(f.still)}" src="films/${esc(f.file)}" aria-label="${esc(f.title)}, the ${esc(GENRE[f.genre])} trailer"></video>` : `<img src="stills/${esc(f.still)}" alt="A frame from a ${esc(GENRE[f.genre])} trailer">`}
<div><h3>${esc(f.title)}</h3>
<p class="about">${GENRE[f.genre]}. Read at <a href="https://github.com/${esc(f.repo)}/commit/${esc(f.head)}">${esc(f.head)}</a>, ${day(f.date)}.</p>
<ol>${f.lines.map((l) => `<li>${esc(l.cards.join(' / '))}<code>${esc(l.command)}</code></li>`).join('')}</ol></div>
</li>`;

export const page = ({ films, ready }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>In a World: your repo, as a movie trailer</title>
<meta name="description" content="One command turns a git repo into a movie trailer with 3D titles and a score. Every line is true. No AI, no upload.">
<meta property="og:title" content="In a World">
<meta property="og:description" content="Your repo, as a movie trailer. Every line is true.">
<meta property="og:url" content="https://romiluz13.github.io/in-a-world/">
<meta property="og:image" content="https://romiluz13.github.io/in-a-world/stills/blockbuster.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#17070a">
<link rel="icon" href="icon.svg">
<link rel="preload" as="font" type="font/woff2" href="fonts/league-gothic.woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
<body>
<main>
<section class="screen" aria-label="Your title on the big screen">
<div class="view"><img src="stills/blockbuster.jpg" alt="A repo name in huge steel letters over a burning sky" fetchpriority="high"><canvas aria-hidden="true"></canvas>
<button class="hold" aria-pressed="false" hidden>Pause</button></div>
</section>
<form class="marquee">
<div class="row"><h1>Your repo, as a movie trailer. Every line is true.</h1></div>
<div class="row name"><label for="repo">Starring</label><input id="repo" name="repo" value="your repo" maxlength="24" autocomplete="off" spellcheck="false"></div>
<fieldset class="genres" aria-label="Genre">
${Object.entries(GENRE).map(([k, v], i) => `<label><input type="radio" name="genre" value="${k}"${i ? '' : ' checked'}><span>${v}</span></label>`).join('\n')}
<div class="command"><code>npx in-a-world --genre blockbuster</code><button type="button" class="button" data-copy>Copy the command</button></div>
</fieldset>
</form>
<div class="pitch">
<p>Type a name on the marquee. That is the real title shot, drawn by the same engine that films your repo.</p>
<p>Then run the command inside a git repo. It reads your commits and files, writes a script and films it, with sound.</p>
<p>You get an MP4 of about 25 seconds, and a list of every word on screen to read before you post it.</p>
</div>
<section class="bill">
<h2>Now showing</h2>
<p class="lead">Three repos you may know. Beside each film is its full script, and the git command that proves each line.</p>
<ol>${films.map((f) => film(f, ready)).join('\n')}</ol>
</section>
<section class="rules">
<h2>Based on a true repo</h2>
<div>
<p><b>No fact, no line.</b> Each joke was written by hand for one number from git. If your repo doesn’t have that number, the line stays out. No AI model writes anything.</p>
<p><b>Small repos are funnier.</b> One commit, no tests and a forgotten TODO is a script. There are lines for zero, for one and for far too many.</p>
<p><b>People stay out of it.</b> No author names, no code and no commit messages on screen. For a work repo, add <code>--discreet</code> and the repo name, file names and commit stay out too.</p>
<p><b>It stays on your computer.</b> No account, no upload. You need Node 22.12, ffmpeg and Chrome, Edge or Chromium.</p>
</div>
</section>
</main>
<footer><p>In a World is not affiliated with the projects shown here, or with any film or studio. MIT licensed. <a href="https://github.com/romiluz13/in-a-world">Code on GitHub</a>. <a href="licenses.txt">Licences of the fonts and code we used</a>.</p></footer>
<script type="module" src="main.js"></script>
</body>
</html>
`;
