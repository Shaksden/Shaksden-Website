# SHAKSDEN

The website at https://shaksden.com. GitHub Pages serves this folder as it is.

## Change the text, dates, prices and links

Edit `content.js` and commit. The site updates within about ten minutes. A link left as `""` shows "Coming soon".

To collect sign-ups, paste your mailing-list form address into `signupUrl`. Until then the form opens the visitor's email app, addressed to `email`.

## What's here

| File | What it is |
| --- | --- |
| `index.html`, `app.js` | The site. Built from `source`, so don't edit these by hand. |
| `content.js` | Everything you can edit. |
| `assets/` | 3D models, pictures and videos. |
| `CNAME` | Points shaksden.com here. Don't delete it. |
| `source/` | The code. |

## Change the design

```
cd source
npm install
python3 build.py
```
