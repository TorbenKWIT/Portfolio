# Portfolio

A plain HTML/CSS/JS portfolio site. No build step and no dependencies.

## Pages

| File              | Page                                      |
| ----------------- | ----------------------------------------- |
| `index.html`      | About me (home)                           |
| `projects.html`   | Project tiles that link to each project   |
| `experience.html` | Past employment timeline                  |
| `resume.html`     | Resume, with PDF download and print       |

## Editing

- **Projects:** edit the `PROJECTS` list at the top of `js/projects.js`. Each entry has
  a title, description, image, url and tags. Put screenshots in `images/projects/`
  (16:10 works best, e.g. 1600×1000).
- **Profile photo:** add `images/profile.jpg` and change the `src` of the `.avatar`
  image in `index.html`.
- **Resume PDF:** put your file at `files/resume.pdf`.
- **Colors and fonts:** change the variables in `:root` at the top of `css/style.css`.
  Dark mode follows the visitor's system setting.
- **Social links:** the footer of each page has GitHub/LinkedIn links to update.

## Preview locally

Open `index.html` in a browser, or run a local server:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy

Any static host works: GitHub Pages, Netlify, Vercel or Cloudflare Pages. Upload the
folder as-is.
