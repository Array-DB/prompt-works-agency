import sys, io, wave, os
mode, root = sys.argv[1:]
if mode == 'stt':
    from faster_whisper import WhisperModel
    model = WhisperModel(os.path.join(root, 'whisper'), device='cpu', compute_type='int8', cpu_threads=4, local_files_only=True)
    segments, _ = model.transcribe(io.BytesIO(sys.stdin.buffer.read()), language='en', beam_size=1)
    sys.stdout.write(' '.join(s.text.strip() for s in segments))
else:
    from piper import PiperVoice
    voice = PiperVoice.load(os.path.join(root, 'en_US-bryce-medium.onnx'))
    output = io.BytesIO()
    with wave.open(output, 'wb') as wav:
        text = sys.stdin.read()
        if hasattr(voice, "synthesize_wav"):
            voice.synthesize_wav(text, wav)
        else:
            voice.synthesize(text, wav)
    sys.stdout.buffer.write(output.getvalue())
