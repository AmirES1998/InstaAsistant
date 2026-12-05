# Theme

## Compact tokens

Current shell, not the new design language:

- --bg #f3f2ee
- --ink #1c1917
- --muted #7c776f
- --faint #a8a29e
- --line #e6e2da
- --card #fffcf9
- --soft #eceae4
- font: Vazirmatn 400/500/600
- body line-height 1.7
- button radius 999px, min-height 42px
- no Tailwind config

## globals.css

```css
:root {
  --bg: #f3f2ee;
  --ink: #1c1917;
  --muted: #7c776f;
  --faint: #a8a29e;
  --line: #e6e2da;
  --card: #fffcf9;
  --soft: #eceae4;
}

* { box-sizing: border-box; }

html { -webkit-font-smoothing: antialiased; }

body {
  margin: 0;
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font), Tahoma, sans-serif;
  line-height: 1.7;
}

a { color: inherit; }

button, input, textarea { font: inherit; color: inherit; }

.gate {
  min-height: 100vh;
  display: grid;
  align-content: center;
  width: min(460px, calc(100% - 40px));
  margin: 0 auto;
  padding: 56px 0;
}

.kicker {
  margin: 0 0 14px;
  color: var(--faint);
  font-size: 12px;
  letter-spacing: 0.04em;
}

h1 {
  margin: 0;
  font-size: clamp(30px, 5vw, 44px);
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1.35;
}

.lede {
  margin: 16px 0 0;
  color: var(--muted);
  font-size: 15px;
}

.fine {
  margin: 14px 0 0;
  color: var(--faint);
  font-size: 13px;
}

.actions { margin-top: 28px; }

.button, .text-button {
  appearance: none;
  border: 0;
  cursor: pointer;
  text-decoration: none;
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 0 18px;
  border-radius: 999px;
  background: var(--ink);
  color: var(--card);
  font-size: 14px;
}

.button:disabled {
  background: var(--soft);
  color: var(--faint);
  cursor: not-allowed;
}

.text-button {
  background: transparent;
  color: var(--muted);
  padding: 0;
  font-size: 13px;
}

.text-button:hover, .history a:hover .topic { color: var(--ink); }

.field {
  width: 100%;
  margin-top: 8px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: transparent;
  outline: none;
}

.field:focus { border-color: var(--ink); }

textarea.field { min-height: 112px; resize: vertical; }

label {
  display: block;
  margin-top: 22px;
  font-size: 14px;
}

.form-error {
  margin: 12px 0 0;
  color: #9f1239;
  font-size: 13px;
}

.top {
  display: flex;
  align-items: center;
  gap: 16px;
  width: min(1080px, calc(100% - 32px));
  margin: 0 auto;
  padding: 22px 0 0;
}

.top a {
  text-decoration: none;
  font-weight: 500;
}

.quota {
  margin-inline-start: auto;
  color: var(--muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.sheet {
  width: min(1080px, calc(100% - 32px));
  margin: 0 auto;
  padding: 36px 0 72px;
}

.composer { max-width: 640px; }

.history {
  max-width: 640px;
  margin: 36px 0 0;
  padding: 0;
  list-style: none;
}

.history a {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
  text-decoration: none;
}

.history .topic { font-size: 15px; }

.history small, .status {
  color: var(--faint);
  font-size: 12px;
}

.report-head { max-width: 720px; }

.report-head h1 { font-size: clamp(28px, 4vw, 40px); }

.tags {
  margin: 14px 0 0;
  color: var(--muted);
  font-size: 13px;
}

.patterns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  max-width: 1080px;
  margin: 28px 0 0;
  padding: 0;
  list-style: none;
}

.patterns li {
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font-size: 14px;
}

.steps {
  max-width: 420px;
  margin: 28px 0 0;
  padding: 0;
  list-style: none;
}

.steps li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--line);
  color: var(--faint);
  font-size: 14px;
}

.steps li.is-current { color: var(--ink); }

.steps li.is-done { color: var(--muted); }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 16px;
  margin-top: 28px;
}

.card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 18px;
  overflow: hidden;
}

.cover {
  position: relative;
  display: block;
  aspect-ratio: 4 / 5;
  background: var(--soft);
  color: white;
  text-decoration: none;
}

.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.45s ease;
}

.card:hover .cover img { transform: scale(1.03); }

.rank, .open {
  position: absolute;
  border-radius: 999px;
  font-size: 12px;
}

.rank {
  top: 12px;
  inset-inline-start: 12px;
  min-width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0 8px;
  background: rgba(255, 252, 249, 0.92);
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.open {
  bottom: 12px;
  inset-inline-start: 12px;
  padding: 5px 10px;
  background: rgba(28, 25, 23, 0.72);
  opacity: 0;
}

.card:hover .open, .cover:focus-visible .open { opacity: 1; }

.body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 16px 16px 18px;
}

.tag { color: var(--muted); font-size: 12px; }

.body h2 {
  margin: 6px 0 0;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.55;
}

.username {
  margin-top: 4px;
  direction: ltr;
  text-align: right;
  color: var(--muted);
  font-size: 13px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  text-align: center;
}

.stats b {
  display: block;
  font-size: 13px;
  font-weight: 500;
  direction: ltr;
  font-variant-numeric: tabular-nums;
}

.stats small {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-size: 11px;
}

.analysis {
  display: grid;
  gap: 12px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.analysis h3 {
  margin: 0;
  color: var(--faint);
  font-size: 12px;
  font-weight: 500;
}

.analysis p { margin: 3px 0 0; font-size: 14px; }

.source {
  margin: 0;
  color: var(--faint);
  font-size: 12px;
}

details { margin-top: 14px; font-size: 13px; }

summary {
  width: fit-content;
  color: var(--muted);
  cursor: pointer;
  list-style: none;
}

summary::-webkit-details-marker { display: none; }

details p {
  margin: 8px 0 0;
  max-height: 220px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.date {
  margin-top: auto;
  padding-top: 14px;
  color: var(--faint);
  font-size: 12px;
}

.date span { direction: ltr; unicode-bidi: isolate; }

.quiet {
  color: var(--muted);
  font-size: 14px;
}

@media (hover: none) {
  .open { opacity: 1; }
}

@media (max-width: 720px) {
  .patterns { grid-template-columns: 1fr; }
  .top, .sheet, .gate { width: min(100% - 32px, 1080px); }
  .open { opacity: 1; }
}

/* Shared visual system */
:root { --bg: #f7f8fc; --ink: #202039; --muted: #65677e; --faint: #72758b; --line: #e7e8f1; --card: #fff; --soft: #eff0f8; --accent: #7150d8; --accent-dark: #5937bd; }
body { background: radial-gradient(ellipse at 90% 0%, #efebfc 0, transparent 45%), var(--bg); }
h1, h2, h3 { font-weight: 600; }
a, button, input, textarea, summary { -webkit-tap-highlight-color: transparent; }
button, a, .field { transition: background .2s, border-color .2s, box-shadow .2s, transform .2s; }
:focus-visible { outline: 3px solid #a995e8; outline-offset: 4px; }
.button { gap: 18px; min-height: 48px; border-radius: 12px; background: var(--accent); box-shadow: 0 5px 14px #7150d824; font-weight: 500; }
.button:hover:not(:disabled) { background: var(--accent-dark); transform: translateY(-2px); }
.button:disabled { box-shadow: none; }
.button.secondary { background: white; border: 1px solid var(--line); color: var(--ink); box-shadow: none; }
.button.secondary:hover { background: #f0ebfc; }
.button span { font-size: 21px; }
.brand { display: inline-flex; align-items: center; gap: 11px; text-decoration: none; font-size: 19px; font-weight: 600; line-height: 1.4; flex-shrink: 0; }
.brand-mark { width: 42px; height: 42px; border-radius: 13px; background: var(--accent); color: white; display: grid; place-items: center; font-size: 33px; }
.brand-accent { color: var(--accent); }
.brand small { display: block; direction: rtl; color: var(--muted); font-size: 10px; font-weight: 400; margin-top: 3px; }
.kicker { color: var(--accent); font-size: 12px; font-weight: 500; letter-spacing: 0; }
.fine { color: var(--muted); font-size: 12px; }
.lede { line-height: 2; }
.top { width: 100%; padding: 20px max(24px, calc((100vw - 1180px) / 2)); background: #ffffffdd; border-bottom: 1px solid var(--line); }
.quota { background: #f1edfb; color: #6949bb; padding: 7px 13px; border-radius: 9px; }
.quota:empty { display: none; }
.top .text-button { padding: 8px 12px; border: 1px solid var(--line); border-radius: 9px; }
.sheet { width: min(1180px, calc(100% - 48px)); padding-top: 46px; }
.studio-heading { display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-bottom: 34px; }
.studio-heading h1 { font-size: clamp(26px, 3vw, 36px); }
.studio-heading .lede { margin-top: 12px; }
.heading-symbol { color: #b5a4e7; font-size: 85px; line-height: 1; padding-inline: 25px; }
.studio-layout { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 28px; align-items: start; }
.composer { max-width: none; border: 1px solid var(--line); border-radius: 20px; padding: 28px; background: white; box-shadow: 0 8px 35px #29204e04; }
.section-label { display: flex; align-items: center; gap: 10px; }
.section-label h2, .section-heading h2 { margin: 0; font-size: 17px; }
.mini-icon { display: grid; place-items: center; width: 33px; height: 33px; background: #f0ebfc; color: var(--accent); border-radius: 10px; }
.field { background: #fafbfe; border-radius: 12px; }
.field:focus { border-color: var(--accent); box-shadow: 0 0 0 4px #7150d810; }
.field::placeholder { color: #8b8da0; font-size: 13px; }
textarea.field { min-height: 145px; }
.suggestions { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; margin-top: 12px; font-size: 11px; color: var(--muted); }
.suggestions button { padding: 5px 9px; border: 1px solid var(--line); border-radius: 7px; background: white; font-size: 11px; cursor: pointer; }
.suggestions button:hover:not(:disabled) { color: var(--accent); border-color: #b7a6e5; background: #f8f5ff; }
.suggestions button:disabled { opacity: .5; cursor: not-allowed; }
.studio-guide { padding: 27px; border-radius: 20px; background: #eeebf8; border: 1px solid #e4dff3; }
.studio-guide h2 { margin: 0; font-size: 23px; line-height: 1.7; }
.studio-guide ol { list-style: none; counter-reset: guide; margin: 28px 0; padding: 0; }
.studio-guide li { position: relative; padding-inline-start: 35px; margin-top: 22px; counter-increment: guide; }
.studio-guide li::before { content: counter(guide, persian); position: absolute; inset-inline-start: 0; top: 0; color: var(--accent); background: white; border-radius: 8px; width: 25px; height: 27px; text-align: center; font-size: 12px; padding-top: 2px; }
.studio-guide strong { font-size: 13px; font-weight: 500; }
.studio-guide p:not(.kicker) { color: var(--muted); font-size: 12px; margin: 5px 0 0; line-height: 1.9; }
.guide-note { border-top: 1px solid #dcd5ed; padding-top: 18px; color: #6e6385; font-size: 12px; }
.history-section { margin-top: 32px; }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 15px; }
.section-heading > span { font-size: 12px; color: var(--muted); }
.history { max-width: none; margin-top: 18px; }
.history li { margin-top: 10px; }
.history a { background: white; border: 1px solid var(--line); border-radius: 12px; padding: 18px; align-items: center; }
.history a:hover { border-color: #c7b8ed; transform: translateX(-3px); }
.history .topic { overflow-wrap: anywhere; }
.history small { display: flex; gap: 12px; align-items: center; flex-shrink: 0; }
.status-badge { padding: 3px 9px; border-radius: 6px; background: var(--soft); }
.status-succeeded { background: #e9f5ef; color: #277253; }
.status-running, .status-queued { background: #f3edff; color: #7550b8; }
.status-failed { background: #fcebee; color: #b13b51; }
.empty-state { text-align: center; border: 1px dashed #d9d9e8; border-radius: 16px; margin-top: 18px; padding: 25px; }
.empty-state > span { font-size: 34px; color: #9d8cc9; }
.empty-state h3 { font-size: 14px; margin: 0; }
.empty-state p { font-size: 12px; color: var(--muted); margin: 7px 0; }
.gate { width: min(470px, calc(100% - 32px)); padding: 48px 0; }
.gate > .brand { justify-self: center; margin-bottom: 30px; }
.auth-card { background: white; border: 1px solid var(--line); box-shadow: 0 20px 70px #38266008; padding: 36px; border-radius: 22px; }
.auth-card h1 { font-size: 25px; }
.auth-card .lede { font-size: 13px; }
.auth-card .button { width: 100%; }
.auth-card #code { text-align: center; font-size: 25px; letter-spacing: 12px; }
.auth-footer { text-align: center; font-size: 12px; color: var(--muted); margin-top: 24px; }
.form-error { padding: 12px 15px; background: #fff0f3; border: 1px solid #f4d6df; border-radius: 10px; }
.back-link { display: inline-block; text-decoration: none; color: var(--muted); font-size: 12px; margin-bottom: 24px; }
.report-head { max-width: none; padding: 30px; background: white; border: 1px solid var(--line); border-radius: 18px; }
.report-head h1 { font-size: 30px; overflow-wrap: anywhere; }
.report-head .lede { max-width: 850px; }
.tags { color: var(--accent); line-height: 2; overflow-wrap: anywhere; }
.patterns { max-width: none; counter-reset: pattern; }
.patterns li { counter-increment: pattern; padding: 20px; border: 1px solid #e3ddf4; border-radius: 14px; background: #f1edfa; line-height: 1.9; }
.patterns li::before { content: "✦  " counter(pattern, persian) " / "; color: var(--accent); display: block; margin-bottom: 8px; }
.steps { max-width: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.steps li { background: white; border: 1px solid var(--line); border-radius: 12px; padding: 20px; flex-direction: column; }
.steps li span:last-child { font-size: 11px; }
.steps li.is-current { background: #eee8fc; border-color: #bcaaeb; color: var(--accent-dark); }
.steps li.is-done { background: #eff8f3; border-color: #d2e8db; color: #34835b; }
.results-heading { margin-top: 36px; }
.grid { gap: 22px; margin-top: 20px; }
.card { border-radius: 18px; box-shadow: 0 5px 25px #29204e05; }
.cover { aspect-ratio: 4 / 4; overflow: hidden; background: #e8e3f1; }
.cover-placeholder { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 64px; color: #8b75b8; }
.cover-placeholder small { font-size: 12px; }
.open { opacity: 1; backdrop-filter: blur(8px); }
.rank { font-weight: 600; }
.body { padding: 20px; }
.body h2 { font-weight: 600; font-size: 17px; }
.tag { color: var(--accent); }
.stats { background: #f8f7fc; border: 0; border-radius: 10px; padding: 12px 4px; }
.stats b { color: var(--accent-dark); }
.analysis h3 { color: var(--accent); }
.analysis p { font-size: 13px; line-height: 1.9; }
.analysis > div:nth-last-child(2) { padding: 12px; background: #f3effb; border-radius: 10px; }
summary { padding: 7px 0; color: var(--accent); }
summary::after { content: " +"; }
details[open] summary::after { content: " −"; }
.landing { width: min(1180px, calc(100% - 64px)); margin: auto; }
.landing-nav { display: flex; align-items: center; justify-content: space-between; padding: 28px 0; border-bottom: 1px solid var(--line); }
.hero { display: grid; grid-template-columns: 1.15fr 1fr; gap: 100px; padding: 75px 0 65px; align-items: center; }
.eyebrow { color: var(--accent); font-size: 12px; display: flex; align-items: center; gap: 8px; margin: 0 0 25px; }
.eyebrow > span { width: 7px; height: 7px; background: var(--accent); border-radius: 50%; box-shadow: 0 0 0 5px #7150d810; }
.hero h1 { font-size: clamp(36px, 4.5vw, 60px); line-height: 1.55; letter-spacing: -.045em; }
.hero h1 em { font-style: normal; color: var(--accent); }
.hero .lede { max-width: 480px; margin-top: 22px; font-size: 15px; }
.hero-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 18px; margin-top: 30px; }
.hero-actions .fine { margin: 0; }
.preview-panel { background: white; padding: 22px; border: 1px solid var(--line); border-radius: 24px; box-shadow: 0 28px 75px #4e367c10; transform: rotate(-2deg); }
.preview-toolbar { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--muted); margin-bottom: 18px; }
.preview-dot { background: #8f77c9; width: 7px; height: 7px; border-radius: 50%; }
.demo-label { margin-inline-start: auto; background: var(--soft); border-radius: 5px; padding: 2px 7px; font-size: 9px; }
.preview-reel { position: relative; overflow: hidden; height: 265px; border-radius: 15px; background: radial-gradient(ellipse at 20% 10%, #b3a1dc, transparent 65%), #514075; color: white; padding: 28px; display: flex; flex-direction: column; justify-content: flex-end; }
.reel-orbit { position: absolute; width: 260px; height: 260px; border: 35px solid #d4c4f233; border-radius: 50%; top: -65px; left: -75px; box-shadow: 0 0 0 25px #d4c4f20c; }
.preview-play { position: absolute; top: 25px; right: 28px; font-size: 35px; }
.preview-caption { font-size: 25px; line-height: 1.8; z-index: 1; }
.preview-caption strong { font-weight: 500; }
.reel-label { font-size: 9px; letter-spacing: 3px; direction: ltr; margin-top: 15px; text-align: right; color: #d2c2ed; }
.insight-row { display: flex; align-items: center; gap: 13px; margin-top: 18px; }
.insight-icon { background: #f2eefb; color: var(--accent); width: 37px; height: 37px; border-radius: 11px; display: grid; place-items: center; font-size: 22px; }
.insight-row strong { font-size: 12px; font-weight: 500; }
.insight-row p { margin: 2px 0 0; font-size: 11px; color: var(--muted); }
.workflow { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--line); border-radius: 18px; background: #ffffffaa; margin-bottom: 45px; }
.workflow article { padding: 28px; }
.workflow article + article { border-inline-start: 1px solid var(--line); }
.step-number { color: var(--accent); font-size: 12px; background: #f0ebfb; border-radius: 7px; padding: 4px 9px; }
.workflow h2 { font-size: 16px; margin: 16px 0 7px; }
.workflow p { font-size: 12px; color: var(--muted); margin: 0; }
.landing-footer { border-top: 1px solid var(--line); padding: 20px 0; display: flex; justify-content: space-between; gap: 15px; font-size: 11px; color: var(--muted); }
@media (max-width: 980px) { .hero { gap: 40px; } .studio-layout { grid-template-columns: minmax(0, 1fr) 260px; gap: 18px; } .studio-guide { padding: 20px; } .history small { flex-direction: column; gap: 4px; } }
@media (max-width: 720px) {
  .top { padding: 16px; gap: 10px; flex-wrap: wrap; }
  .brand { font-size: 16px; gap: 8px; } .brand-mark { width: 35px; height: 35px; font-size: 28px; }
  .quota { font-size: 10px; padding: 5px 8px; } .top .text-button { font-size: 11px; }
  .sheet { width: calc(100% - 32px); padding-top: 28px; }
  .studio-layout { grid-template-columns: 1fr; } .studio-guide { margin-top: 8px; }
  .studio-heading { margin-bottom: 25px; } .heading-symbol { display: none; }
  .composer { padding: 20px; } .composer .button { width: 100%; }
  .section-heading { align-items: start; flex-wrap: wrap; gap: 5px; }
  .history a { align-items: start; } .history small { font-size: 10px; }
  .report-head { padding: 22px; } .report-head h1 { font-size: 26px; }
  .steps { grid-template-columns: repeat(2, 1fr); } .steps li { padding: 15px; }
  .landing { width: calc(100% - 36px); } .landing-nav { padding: 20px 0; gap: 12px; }
  .landing-nav .button { min-height: 40px; padding: 0 11px; font-size: 11px; gap: 9px; }
  .hero { grid-template-columns: 1fr; gap: 40px; padding: 45px 0; }
  .hero h1 { font-size: 42px; } .hero .lede { font-size: 14px; }
  .preview-panel { transform: none; max-width: 480px; width: 100%; justify-self: center; }
  .workflow { grid-template-columns: 1fr; } .workflow article + article { border-inline-start: 0; border-top: 1px solid var(--line); }
  .workflow article { padding: 24px; } .landing-footer { flex-direction: column; gap: 7px; }
  .auth-card { padding: 26px; } .auth-card h1 { font-size: 23px; }
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; animation: none !important; } }

/* Credit packs and mock checkout */
.payment-notice { background: #fff7e6; border: 1px solid #eddbb2; color: #795a21; padding: 16px 20px; border-radius: 12px; font-size: 13px; margin-bottom: 24px; }
.payment-notice a { font-weight: 600; }
.credit-balance { text-align: center; background: #eee8fc; color: var(--accent-dark); border-radius: 16px; padding: 16px 24px; font-size: 32px; flex-shrink: 0; }
.credit-balance small { display: block; font-size: 11px; }
.plans-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; }
.plan-card { padding: 28px; background: white; border: 1px solid var(--line); border-radius: 20px; }
.plan-card.featured { border-color: #b4a0e6; box-shadow: 0 8px 30px #7150d810; }
.plan-card h2 { font-size: 38px; margin: 0; }
.plan-card h2 span { font-size: 14px; font-weight: 400; }
.plan-price { font-size: 23px; font-weight: 600; color: var(--accent-dark); margin: 22px 0; }
.plan-card ul { padding-inline-start: 20px; color: var(--muted); font-size: 12px; line-height: 2.8; margin-bottom: 24px; }
.plan-card .button { width: 100%; font-size: 12px; }
.purchase-history { max-width: none; }
.purchase-history small { color: var(--muted); font-size: 11px; margin-top: 6px; }
.purchase-history .status-badge { font-size: 11px; flex-shrink: 0; }
.checkout-card { max-width: 650px; margin: 20px auto; padding: 36px; border: 1px solid var(--line); border-radius: 22px; background: white; }
.checkout-card h1 { font-size: 32px; }
.purchase-details { margin: 30px 0; }
.purchase-details > div { display: flex; gap: 20px; justify-content: space-between; border-bottom: 1px solid var(--line); padding: 15px 0; font-size: 14px; }
.purchase-details dt { color: var(--muted); flex-shrink: 0; }
.purchase-details dd { margin: 0; overflow-wrap: anywhere; }
.purchase-id { font-size: 11px; align-self: center; }
.checkout-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.buy-credits-link { color: var(--accent); white-space: nowrap; }
@media (max-width: 800px) { .plans-grid { grid-template-columns: 1fr; } .plan-card { padding: 24px; } .credit-balance { padding: 12px; font-size: 24px; } }
@media (max-width: 480px) { .checkout-card { padding: 24px 18px; } .checkout-card h1 { font-size: 26px; } .checkout-actions .button { width: 100%; } .purchase-details > div { flex-wrap: wrap; gap: 6px; } .credit-balance { display: none; } .purchase-history a { flex-wrap: wrap; } .buy-credits-link { font-size: 11px; } }

```
