# Lingua

Lingua translates typed messages and turns of speech in a browser. The two modes use the same translation function.

## Try it

Choose the input and output languages. Type a sentence and press Translate or tap Speak and pause after a sentence. The transcript appears in the input box and can be corrected and translated again. Tap Listen for spoken playback. Select Conversation for two people taking turns. Tap a language to speak in it, or type and press Enter. Use the language button beside the typing box to change who is speaking.

For a first test, select English and Hindi, then try “Where is the station?” or type your own question. Try “Aap kaise ho?” with Hindi selected as the input language.

## Run your own copy

1. Extract this ZIP file. Open the extracted Lingua folder in a terminal.
2. On Windows with Python installed run `py -m http.server 8000 --bind 127.0.0.1 --directory dist`. On macOS or Linux use `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`.
3. Open [the local app](http://127.0.0.1:8000/) in a browser on that computer. Stop the server with Ctrl+C.

For phone access, host the contents of dist over HTTPS. A microphone usually needs HTTPS or a local server and the browser’s permission. Directly opening index.html as a file can block JavaScript modules. No installation of JavaScript dependencies or API key is needed.

## How the pieces fit

- `dist/index.html` lays out the two modes. `style.css` handles wide and narrow screens.
- `dist/app.js` connects the input, translation, browser speech recognition, speech synthesis, clipboard and local history. For example, microphone() listens for one person, run() requests text translation, and read() speaks the result.
- `dist/phrases.js` lists the languages, speech locales, common phrases and spelling variants. Each row uses the same order of phrases as English. Keep every row aligned when extending the list.
- `dist/engine.js` checks the phrasebook, then a ready browser translation model, then the MyMemory API if enabled. The service accepts short segments, so long messages are divided by UTF-8 size. To change providers, replace online(). Keep any private API key on a server.
- `dist/icons.js`, the SVG artwork, and the fonts are local assets. See Fonts.txt for the font license.

## Privacy and limits

The app does not keep audio. Browser speech recognition and playback can use remote services and vary by language and device. If speech is unavailable, use keyboard dictation or type. Speech is turn by turn. A session transcript lasts until it is cleared or the tab reloads. History keeps the most recent 60 translations on this browser unless disabled. Bookmarks stay until removed.

Online translation sends text and speech transcripts to [MyMemory](https://mymemory.translated.net/doc/spec.php) as HTTPS requests. [Usage limits](https://mymemory.translated.net/doc/usagelimits.php) apply. Avoid confidential material. Turn off Online text translation in Settings to use the 24 built-in phrases per language and browser translation where supported. The first use of a browser model can download a language pack. This setting does not control the browser’s speech services. Translation quality varies. Check important wording with a fluent speaker.

## Test and package

With Node.js 24 or later, run `node --test tests/*.mjs` in a shell that expands wildcards, or `node --test tests/engine.test.mjs tests/speech.test.mjs` on Windows. The tests use simulated speech and network responses. Test physical microphone input and audio on your target devices too.

Run `python3 bundle.py` or `py bundle.py` after edits to refresh the optional source download in Settings. The bundle includes the files in this guide and excludes the generated ZIP itself.
