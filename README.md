# Sagar Rudagi — Portfolio

Personal portfolio site, served by GitHub Pages from the `main` branch at https://sagarrudagi.github.io

## Folder structure

```text
index.html                  Homepage (single page)
robots.txt                  Search engine rules
sitemap.xml                 Sitemap for search engines
css/                        Stylesheets loaded by index.html
  base.css
  layout.css
  components.css
js/
  main.js                   Site behaviour: nav, filters and modals
  legacy/scripts.js         Old unlinked script, kept for reference
assets/
  images/                   Hero image and link preview card (og-card.png)
  icons/                    Favicon and contact icons
  skills/                   Skill icons
  certificates/             Certificate images shown in the modal
    pdfs/                   Certificate PDFs
  documents/
    transcripts/            Degree transcripts
    resume/                 Resume PDF (not linked from the site)
```

## Updating the site

1. Edit `index.html` for content changes.
2. Put new files in the folder that matches their type, following the structure above.
3. Update the file path in `index.html` whenever a file moves or gets renamed.
4. Check the page locally before publishing, for example with `python3 -m http.server` in this folder.
5. Commit to `main` to publish. GitHub Pages serves the new version within a few minutes.
