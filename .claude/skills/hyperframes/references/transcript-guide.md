# Transcript Guide

> **Andy's fork (2026-12-08).** Transcription runs through OperatorOS's shared
> entry point, not `npx hyperframes transcribe <media>`. The HyperFrames CLI
> transcribes with whisper.cpp, and its models are deleted on this Mac. Andy:
> "Keep Parakeet version 3 as a backup and use Cohere full for everything."
> Never download a Whisper model, and never use a Whisper API as a fallback.

## How Transcripts Are Generated

From the video project folder, `scripts/transcribe.mjs` runs
`$OPERATOROS_ROOT/_shared/scripts/transcribe.py` (tuned full Cohere Transcribe
by default; `OPERATOROS_ROOT` defaults to `/Users/andy/Projects/OperatorOS`). It
then converts the result into the `transcript.json` word array HyperFrames reads:

```bash
cd video-projects/<project>
node ../../scripts/transcribe.mjs assets/<file>.mp4                    # Cohere
node ../../scripts/transcribe.mjs assets/<file>.mp4 --engine parakeet  # Parakeet v3 backup
node ../../scripts/transcribe.mjs <stem>.json                          # convert an existing OperatorOS JSON
```

- **Writes** `transcript.json`: `[{ "id": "w0", "text": "Hello", "start": 0.0, "end": 0.5 }, ...]`. This is the same normalized word array that `hyperframes transcribe` writes.
- **Keeps** the entry point's full outputs in `transcript-asr/`: `<stem>.json`, `.srt`, `.vtt`, `.txt` and `.tsv`, with `asr_provenance` naming the engine and model.
- `--project <dir>` writes both somewhere other than the current folder.
- **Patching caption HTML:** to have HyperFrames patch an existing caption composition with the words, run `npx hyperframes transcribe transcript.json` in the project folder afterwards. That command only imports the file; it does not transcribe.
- **Projects scaffolded with media:** `npx hyperframes init --video/--audio` transcribes with Whisper and downloads its model. Always pass `--skip-transcribe`, then run the script above.

The canonical OperatorOS JSON (`{segments:[{words:[{start,end,word}]}]}`) is not a format HyperFrames recognizes. Always import the converted `transcript.json`, not `transcript-asr/<stem>.json`.

The `hyperframes transcribe` importer still reads existing transcripts:

```bash
npx hyperframes transcribe captions.srt
npx hyperframes transcribe captions.vtt
```

## Supported Input Formats

The CLI importer (`npx hyperframes transcribe <file>`) auto-detects and normalizes these formats. The Whisper rows are legacy: they cover old files only, and nothing new is generated that way.

| Format                | Extension | Source                                                                      | Word-level?       |
| --------------------- | --------- | --------------------------------------------------------------------------- | ----------------- |
| whisper.cpp JSON      | `.json`   | `hyperframes init --video`, `hyperframes transcribe`                        | Yes               |
| OpenAI Whisper API    | `.json`   | `openai.audio.transcriptions.create({ timestamp_granularities: ["word"] })` | Yes               |
| SRT subtitles         | `.srt`    | Video editors, subtitle tools, YouTube                                      | No (phrase-level) |
| VTT subtitles         | `.vtt`    | Web players, YouTube, transcription services                                | No (phrase-level) |
| Normalized word array | `.json`   | `scripts/transcribe.mjs` (OperatorOS Cohere), or any tool                   | Yes               |

**Word-level timestamps produce better captions.** SRT/VTT give phrase-level timing, which works but can't do per-word animation effects.

## Engine Notes

| Engine                      | How                      | Notes                                                                                   |
| --------------------------- | ------------------------ | --------------------------------------------------------------------------------------- |
| Cohere Transcribe (default) | no flag                  | Best word timing; English in practice. Falls back to Parakeet by itself if Cohere fails. |
| Parakeet v3 (backup)        | `--engine parakeet`      | Looser word timing after pauses.                                                        |

- Neither engine gives word confidence or speaker labels.
- Segments split at sentence ends.
- For non-English audio, stop and tell Andy. Do not switch to Whisper.
- **Music and vocals over instrumentation:** automated lyrics are unreliable. Provide the known lyrics as an SRT/VTT and import them with `npx hyperframes transcribe lyrics.srt`.

## Transcript Quality Check (Mandatory)

After every transcription, **read the transcript and check for quality issues before proceeding.** Bad transcripts produce nonsensical captions. Never skip this step.

### What to look for

| Signal                       | Example                                | Cause                                                                        |
| ---------------------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| Music note tokens (`♪`, `�`) | `{ "text": "♪" }` or `{ "text": "�" }` | The engine detected music, not speech                                        |
| Garbled / nonsense words     | "Do a chin", "Get so gay", "huh"       | Model misheard lyrics or background noise                                    |
| Long gaps with no words      | 20+ seconds of only `♪` tokens         | Instrumental section — expected, but high ratio means speech is being missed |
| Repeated filler              | Many "huh", "uh", "oh" entries         | Model is hallucinating on music                                              |
| Very short word spans        | Words with `end - start < 0.05`        | Unreliable timestamp alignment                                               |

### Automatic retry rules

**If more than 20% of entries are `♪`/`�` tokens, or the transcript contains obvious nonsense words, the transcription failed.** Do not proceed with the bad transcript. Instead:

1. **Retry with the backup engine:**
   ```bash
   node ../../scripts/transcribe.mjs <file> --engine parakeet
   ```
2. **If that also fails**, tell Andy the audio is too noisy for local transcription and suggest providing the words manually as an SRT/VTT file. Never fall back to a Whisper model or API.
3. **Always clean the transcript** before building captions. Filter out `♪`/`�` tokens and entries whose `text` is a single non-word character. Only real words should reach the caption composition.

### Cleaning a transcript

After transcription (even with a good model), strip non-word entries:

```js
var raw = JSON.parse(transcriptJson);
var words = raw.filter(function (w) {
  if (!w.text || w.text.trim().length === 0) return false;
  if (/^[♪�\u266a\u266b\u266c\u266d\u266e\u266f]+$/.test(w.text)) return false;
  if (/^(huh|uh|um|ah|oh)$/i.test(w.text) && w.end - w.start < 0.1) return false;
  return true;
});
```

## If No Transcript Exists

1. Check the project folder for `transcript.json`, `.srt` or `.vtt` files.
2. If none are found, transcribe:
   ```bash
   node ../../scripts/transcribe.mjs <audio-or-video-file>
   ```
3. **Read the transcript and run the quality check** (see above). If it fails, retry with `--engine parakeet`, or ask for the words as an SRT/VTT.
