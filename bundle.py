"""Build the source download using only the Python standard library."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root = Path(__file__).resolve().parent
assets = ('index.html','app.js','style.css','engine.js','icons.js','phrases.js',
          'live.js','capture.js','live.css','detect.js','whisper.js','audio-worklet.js','segment.js','sample.pcm','station.pcm',
          'dictation.js','sentences.js','routing.js','pair.js','voice/recognize.js','voice/vosk.js',
          'voice/Apache-2.0.txt','voice/NOTICE.txt','voice/bank.js',
          'english/worker.js','english/features.js','english/decode.js','english/files.js',
          'english/LICENSE.txt','english/NOTICE.txt','context.js','context/files.js','context/infer.js','context/worker.js',
          'context/ort.wasm.min.mjs','context/ort-wasm-simd-threaded.mjs',
          'context/ORT-LICENSE.txt','context/NOTICE.txt',
          'journey.svg','mark.svg','deva.woff2','inter.woff2','Fonts.txt')
sources = ['bundle.py','prepare_speech.py','prepare_context.py','prepare_english.py','README.md','tests/enhanced.test.mjs','tests/context.test.mjs','tests/bilingual.test.mjs','tests/continuous.test.mjs','tests/engine.test.mjs','tests/speech.test.mjs','tests/live.test.mjs','tests/audio-check.html']
sources.extend('dist/'+name for name in assets)
output = root / 'dist/Lingua-source.zip'
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as bundle:
    for name in sources:
        bundle.write(root / name, 'Lingua/'+name)
with ZipFile(output) as bundle:
    assert bundle.testzip() is None
    assert len(bundle.namelist()) == len(sources)
