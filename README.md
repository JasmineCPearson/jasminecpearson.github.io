# Personal website

A plain HTML/CSS personal site for GitHub Pages. The home page follows jasminexli.com
(intro, "Currently" list, bio paragraphs, recent writing). The blog follows Lil'Log
(lilianweng.github.io): PaperMod-style post cards, date | reading time | author line,
auto table of contents, math, and a dark mode toggle.

No build step, no Ruby, no Jekyll. Edit the HTML, push, done.

## Deploy (about 5 minutes)

1. Create a GitHub repo named **`your-username.github.io`** (exactly your username).
   That gives you the root URL `https://your-username.github.io/`.
   (Any other repo name works too; the site will just live at `/repo-name/`.)
2. Upload everything in this folder to the repo, including the hidden `.nojekyll` file:
   ```bash
   cd personal-site
   git init && git add -A && git commit -m "Initial site"
   git branch -M main
   git remote add origin https://github.com/your-username/your-username.github.io.git
   git push -u origin main
   ```
3. In the repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   branch `main`, folder `/ (root)`. Save. The site is live in a minute or two.

## Make it yours (checklist)

- [x] Find/replace `Your Name` in every `.html` file
- [ ] Replace `you@example.com`, `your-username`, `your-handle` links (in `index.html`)
- [x] Swap in your photo (now `images/web/avatar.jpg`)
- [x] Add your resume (`files/Pearson_Jasmine_Resume.pdf`, shown on `resume.html`)
- [ ] Fill in the `[bracketed]` placeholders in `index.html`, `projects.html`, `about.html`
- [ ] Delete the placeholder post entry in `posts/index.html`

## Writing a new post

1. Copy `posts/hello-world.html` → `posts/my-new-post.html`; edit the `<title>`, heading, date,
   and the content inside `<div class="post-content">`.
   The table of contents and reading time fill in automatically.
2. In `posts/index.html`, copy an `<article class="post-entry">` block to the top of the list and
   point it at your new file. Optionally do the same on the home page under "Recent writing".

Math: `$inline$` and `$$display$$` (KaTeX). Remove the three KaTeX lines in a post's `<head>` if
it has no equations.

## Link hover previews

Hovering an outside link shows a small preview card (title, description, image).
The cards come from `assets/data/link-previews.json`. After you add or change a link, rebuild it:

```
python3 scripts/build_link_previews.py
```

Some sites block the script (WSJ, Amazon). It lists any link it couldn't preview; write
those cards by hand in `scripts/link_preview_overrides.json`. Entries there always win.

## Files

```
index.html            Home (intro, currently, about, recent writing)
posts/index.html      Blog list
posts/hello-world.html  Post template
projects.html         Projects / work
about.html            "About Me" page (bio, hobbies, art)
404.html              Not-found page
assets/css/style.css  All styling (colors are CSS variables at the top)
assets/js/main.js     Dark mode, TOC, reading time, back-to-top
.nojekyll             Tells GitHub Pages to serve files as-is
```

## Custom domain (optional)

Buy a domain, add a file named `CNAME` containing just `yourdomain.com`, and follow
GitHub's "Managing a custom domain" guide for the DNS records.
