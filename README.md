# Lingua

Lingua translates text, turns of speech, and continuous audio in your browser. Choose Live for automatic language detection and hands-free turns. Text & voice and Conversation also support one phrase at a time.

## English and Hindi live captions

Open the site with `?pair=en-hi#live` or choose Live, Microphone, English + Hindi. Start listening, grant access and wait for Listening. The first session loads about 86 MB of speech models and software. Auto compares two local recognizers while you speak. Tap English or हिन्दी to pin one language. The first words are provisional and can change. Short pauses finalize translations. The text translator uses a local phrasebook, available browser translation or MyMemory if enabled. Interim text uses only local translation. The layout and timings vary with browser speed, network and microphone quality.

Fast mic is an optional microphone mode for supported browsers. It uses browser dictation instead of the two recognition models. Choose English or हिन्दी yourself as speakers change. Your browser may send audio to its provider. Switching off online text translation does not change that. The local sample tests the local model even when Fast mic is selected.

For a source ZIP, run `python3 prepare_speech.py` (or `py prepare_speech.py` on Windows) before serving the project to get the separate English and Hindi model packs. They are already present in the hosted app. Speech runtime and model credits are in dist/voice/NOTICE.txt.

## Live interpreting

1. Set **My language**. The initial choice is Hindi. Choose **Auto-detect** for the spoken language or select a known source to improve accuracy.
2. Choose **Microphone** for a face-to-face conversation. With **Translate both ways** on, ask the other person to speak first. Wait for the translation before replying. When the app hears your own language it translates into the last other language detected. While you wait for the other speaker, typed replies can use the same translation path.
3. Select **Start listening** and grant permission. The general Auto-detect option downloads the multilingual Whisper model and its runtime. Wait for the listening indicator. For a test without microphone access, select **Try a voice sample**.
4. To follow a meeting or video in a desktop browser, choose **Tab or screen**, then **Share audio**. Choose the relevant tab with audio enabled. To interpret a desktop call, choose a screen with system audio where offered. System audio can contain notifications and other apps. Lingua never processes the video. Get permission before sharing anyone’s speech.
5. **Include my microphone** adds your voice separately for a meeting. Use a headset to reduce echo. **Speak translations** plays locally through your system output. Lingua does not send translated speech to the remote caller. Copy a translation into chat if you want to share it.
6. Use **Float captions** to keep the latest line visible over other windows. Keep Lingua open and the device awake. Mobile or power-saving modes can suspend audio. Pause temporarily mutes audio input. Stop releases tracks and cancels pending work. Let the final caption appear before stopping.
7. Tap **Edit** to correct text or language, or **Export** to save a bilingual text file or an SRT subtitle file. Timings are approximate session times. A caption without a translation uses its original text in SRT. Clearing or reloading removes the Live transcript.

Each utterance is transcribed after a brief pause, or in chunks during continuous speech. Speed depends on your device. Long backlogs can skip audio and trigger a warning. Translation may be inaccurate for short or mixed-language speech. In Settings, prepare browser translation for each direction on supported devices to reduce dependence on the free online service. For a private conversation, disable online translation first. Browser voice playback can still use a network service.

The Live session uses a pinned Transformers.js runtime from jsDelivr and the multilingual [Whisper tiny model](https://huggingface.co/onnx-community/whisper-tiny) from Hugging Face. Audio is processed on your device. Online translations send text, including speech transcripts, to MyMemory if used. The synthetic English voice sample was generated with Flite and contains no recorded conversation.

## Text and turn-by-turn translation

Choose the input and output languages. Type a sentence and press Translate or tap Speak and pause after a sentence. The transcript appears in the input box and can be corrected and translated again. Tap Listen for spoken playback. Select Conversation for two people taking turns. Tap a language to speak in it, or type and press Enter. Use the language button beside the typing box to change who is speaking.

For a first test, select English and Hindi, then try “Where is the station?” or type your own question. Try “Aap kaise ho?” with Hindi selected as the input language.

## Run your own copy

1. Extract this ZIP file. Open the extracted Lingua folder in a terminal.
2. On Windows with Python installed run `py -m http.server 8000 --bind 127.0.0.1 --directory dist`. On macOS or Linux use `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`.
3. Open [the local app](http://127.0.0.1:8000/) in a browser on that computer. Stop the server with Ctrl+C.

For phone access, host the contents of dist over HTTPS. A microphone usually needs HTTPS or a local server and the browser’s permission. Directly opening index.html as a file can block JavaScript modules. No installation of JavaScript dependencies or API key is needed. The Live speech model and runtime need internet access on first use.

## How the pieces fit

- `dist/index.html` lays out the three modes. `style.css` handles wide and narrow screens.
- `dist/app.js` connects the input, translation, browser speech recognition, speech synthesis, clipboard and local history. For example, microphone() listens for one person, run() requests text translation, and read() speaks the result.
- `dist/live.js` manages the Live session, controls, caption windows and transcript. `dist/detect.js` handles typed language detection, reply direction and subtitles. `dist/live.css` styles Live.
- `dist/capture.js`, `dist/audio-worklet.js` and `dist/segment.js` collect audio, resample it and find speech boundaries. `dist/whisper.js` is the speech worker.
- `dist/phrases.js` lists the languages, speech locales, common phrases and spelling variants. Each row uses the same order of phrases as English. Keep every row aligned when extending the list.
- `dist/engine.js` checks the phrasebook, then a ready browser translation model, then the MyMemory API if enabled. The service accepts short segments, so long messages are divided by UTF-8 size. To change providers, replace online(). Keep any private API key on a server.
- `dist/icons.js`, the SVG artwork, and the fonts are local assets. See Fonts.txt for the font license.

## Privacy and limits

The app buffers audio while interpreting and does not store recordings persistently. Only public speech model files are cached for future sessions. Browser speech recognition and playback can use remote services and vary by language and device. If speech is unavailable, use keyboard dictation or type. Outside Live, speech is turn by turn. Live session transcripts last until cleared or the tab reloads and are excluded from History. For the other two modes, History keeps the most recent 60 translations on this browser unless disabled. Bookmarks stay until removed.

Online translation sends text and speech transcripts to [MyMemory](https://mymemory.translated.net/doc/spec.php) as HTTPS requests. [Usage limits](https://mymemory.translated.net/doc/usagelimits.php) apply. Avoid confidential material. Turn off Online text translation in Settings to use the 24 built-in phrases per language and browser translation where supported. The first use of a browser model can download a language pack. This setting does not control the browser’s speech services. Translation quality varies. Check important wording with a fluent speaker.

## Test and package

With Node.js 24 or later, run `node --test tests/*.mjs` in a shell that expands wildcards, or `node --test tests/engine.test.mjs tests/speech.test.mjs tests/live.test.mjs tests/bilingual.test.mjs` on Windows. The tests use simulated speech and network responses. For a real browser audio test, temporarily copy tests/audio-check.html into dist, open /audio-check.html on the local server and run the test. This streams the speech sample twice, checks segmentation and releases the browser tracks. Remove the temporary copy before hosting. Test physical microphone input and audio on your target devices too.

Run `python3 bundle.py` or `py bundle.py` after edits to refresh the optional source download in Settings. The bundle includes the files in this guide and excludes the generated ZIP itself.
