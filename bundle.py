"""Build the source download using only the Python standard library."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root = Path(__file__).resolve().parent
assets = ('index.html','app.js','style.css','engine.js','icons.js','phrases.js',
          'live.js','capture.js','live.css','detect.js','whisper.js','audio-worklet.js','segment.js','sample.pcm',
          'journey.svg','mark.svg','deva.woff2','inter.woff2','Fonts.txt')
sources = ['bundle.py','README.md','tests/engine.test.mjs','tests/speech.test.mjs','tests/live.test.mjs','tests/audio-check.html']
sources.extend('dist/'+name for name in assets)
output = root / 'dist/Lingua-source.zip'
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as bundle:
    for name in sources:
        bundle.write(root / name, 'Lingua/'+name)
with ZipFile(output) as bundle:
    assert bundle.testzip() is None
    assert len(bundle.namelist()) == len(sources)
