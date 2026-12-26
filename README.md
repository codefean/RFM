# Remote Field Work

The website for Remote Field Work, issue no. 1. The home page is the zine's cover, with the stories beside it. Each drawing opens a story.

GitHub Pages builds the site for you. Whenever you save a change here, the live site updates itself, usually within a couple of minutes.

## Add or change a story

Once the site is online, go to `/write.html` on it, which for now is `https://codefean.github.io/RFM/write.html`. Nothing on the site links there, so bookmark it. It works on a phone too.

1. Choose a story from the list, or **A new story**.
2. Fill in the details, then write or paste the text. Italics and bold survive a paste from Word or Google Docs.
3. Choose who can read it and type the password.
4. Press **make the file**. It downloads a locked file with the right name, such as `05-the-legend-of-stick-butt.md`.
5. On GitHub, open the `_stories` folder, choose **Add file > Upload files**, drop it in and press **Commit changes**. A file with the same name replaces the old one.

To change a story that already has text, choose it, type the password and press **open current text**.

Anyone who finds the page can open it, but it shows nothing secret, and only someone signed in to your GitHub account can add the file to the site.

**Never paste a story straight into these files if you want it locked.** Anyone can read the files in a public repository. Until a story has text, unlocking it shows "This one's still being written down."

Anything typed under the second row of dashes is not locked. The writing page calls this the **Opening**.

## Passwords

One password opens every story. The other opens only the stories marked `access: some`. The passwords aren't written anywhere in these files, so keep them somewhere safe, and never add them here.

Changing a story's `access` means locking it again, which the writing page does. Changing a password can't be done there: it means remaking `_data/locks.yml` and locking every story again.

## Change the details

- **title**: keep the quotation marks around it.
- **number**: where it comes in the order. It becomes the Roman numeral.
- **city**: "Not specified" shows only the country.
- **country**: Malaysia, England, Switzerland, USA, Wales, Denmark and Sweden each have their sign. Others show without one, unless you add a drawing to `_data/countries.yml`.
- **figure**: the drawing that goes with it. All the names are in `_data/figures.yml`, including the nine people from the printed back cover.
- **access**: `some` opens with either password, `all` only with the one for everything. Delete the line to leave a story open to everyone, with its text typed in as normal.
- **permalink**: the story's web address.
- **sealed**: the locked text. Leave it as it is.
- **author**: optional. Add a line such as `author: "Name"` to show a byline.
- **summary**: optional. A sentence to show when someone shares a link to the story.

The writing page fills all of these in for you, and its list always matches the stories on the site. To remove a story, delete its file.

## The bottom of the page

The nine people and the two lines under them come from the printed back cover. The web address and email are drawings (`address.svg` and `email.svg` in `assets/art`), so changing the email in `_config.yml` changes where the link goes, but not how it looks.

## Start a new issue

Change `issue` and `year` in `_config.yml`.

## Put it online

1. On github.com, make a new repository. On a free account it has to be **public**, which means anyone can read the files in it, drafts included.
2. Choose **Add file > Upload files** and drag in everything from this folder. Keep the folders as they are.
3. Go to **Settings > Pages**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
4. After a minute or two the site is live at `https://codefean.github.io/RFM/`.

## Connect www.remotefieldwork.com

1. Buy the domain, if you haven't yet.
2. In **Settings > Pages > Custom domain**, enter `www.remotefieldwork.com` and save. GitHub adds a file called `CNAME`. Leave it there.
3. Where you bought the domain, open its DNS settings and add these records:

   | Type  | Name  | Value                     |
   |-------|-------|---------------------------|
   | CNAME | `www` | `codefean.github.io` |
   | A     | `@`   | `185.199.108.153`         |
   | A     | `@`   | `185.199.109.153`         |
   | A     | `@`   | `185.199.110.153`         |
   | A     | `@`   | `185.199.111.153`         |

   The four A records make `remotefieldwork.com` without the www work too.
4. In `_config.yml`, change `url` to `https://www.remotefieldwork.com` and `baseurl` to `""`.
5. When GitHub says the DNS check passed, tick **Enforce HTTPS**. This can take up to a day.

GitHub's own guide: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site

## Fonts

EB Garamond and Archivo, both free to use under the SIL Open Font License. The licenses are in `assets/fonts`.
