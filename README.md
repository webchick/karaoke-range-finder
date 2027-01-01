# Karaoke range finder

Enter your birth year, slide your voice up and then down to find your highest and lowest comfortable notes, and get karaoke songs you probably know that fit your voice, with key-change advice. It's built to work in a noisy karaoke bar.

It's a static site: no build step, no server and no accounts. Audio is analysed in the browser and never recorded or uploaded. Your range, setlist and your group's names are saved only in your own browser.

If you already know your range, say from another phone, you can enter the two notes. Nobody has to sing: skip it and you get well-known songs that suit most voices. Kids aged 12 and under start on family songs. If anyone is under 18, songs in `EXPLICIT` and `MATURE` start hidden; the switch can show them again.

Karaoke regulars can add up to three go-to songs each, and picks lean towards songs like them, solo or together. Duet mode and group mode for up to six people also work from one phone.

## Run it

Browsers only allow the microphone on `https://` or `localhost`:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it does |
|---|---|
| `songs.js` | The songs, their ranges, genres and "tough for anyone" and explicit lists. Edit this to add songs. |
| `music.js` | Pitch detection, noise handling, song matching and personal difficulty. |
| `app.js` | The screens, microphone and playback. |
| `index.html` | Layout and styles. |

## Adding a song

Add a line to `SONGS` in `songs.js`, then add the title to at least one list in `GENRES`:

```js
["Title", "Artist", 1999, "A2", "F4", 1, "about"],
```

Use the notes as they sound. Sheet music often writes men's parts an octave higher than they are sung.

For a mostly rapped song, use `"rap"` as the last value. Its range isn't checked.

For a duet, add the parts to `DUETS`. Both singers share one key, and each can move to their own octave.

For a song that splits three or more ways, add the parts to `TEAM`. Other songs get one or two leads from whoever fits, and everyone else joins the chorus.

If a song isn't mainly in English, add it to `LANG`. Add songs to `THEMES` for theme nights; decades are automatic.

`ANTHEMS` holds the songs kids go wild for, mixed into the picks for under-16s.

Every song needs a length in `LENGTHS`, in seconds. Then, if they apply, add it to `PARTY` (fun and singable), `CALL` (the crowd answers back) and `DRAG` (long breaks or outros, or very repetitive).

## Song data

Many ranges come from [Singing Carrots](https://singingcarrots.com/), some moved an octave to match how they sound. Ranges marked `about` are estimates, or cases where sources disagree. Duet and group parts are estimates. Lengths mostly come from Wikipedia. Genres, crowd-pleasers, dead-air warnings and the tough and explicit lists are judgement calls.

Run `./stamp.sh` before each commit. It updates the `?v=` tags in `index.html`, so browsers fetch changed scripts instead of using saved ones.
