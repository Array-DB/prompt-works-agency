#!/usr/bin/env bash
set -euo pipefail
root="$HOME/.local/share/promptworks-g0-voice"
mkdir -p "$root"
python3 -m venv "$root/venv"
"$root/venv/bin/python" -m pip install 'piper-tts>=1.3,<2' 'faster-whisper>=1.1,<2' huggingface-hub
"$root/venv/bin/python" - "$root" <<'PY'
import sys
from huggingface_hub import snapshot_download, hf_hub_download
root=sys.argv[1]
snapshot_download('Systran/faster-whisper-base.en',local_dir=root+'/whisper')
for suffix in ('.onnx','.onnx.json'):
    path='en/en_US/bryce/medium/en_US-bryce-medium'+suffix
    import shutil
    shutil.copyfile(hf_hub_download('rhasspy/piper-voices',path),root+'/en_US-bryce-medium'+suffix)
PY
# Verify the installed synthesis engine before reporting success.
printf 'Agent G0 online.' | "$root/venv/bin/python" "$(dirname "$0")/../src/agency/g0-voice.py" tts "$root" > "$root/voice-test.wav"
printf 'Voice test created: %s/voice-test.wav\n' "$root"
