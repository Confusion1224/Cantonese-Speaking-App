// recorder.js
// Records 16-bit PCM WAV, 16kHz, mono; the practice app caps recordings at 5 seconds.

async function recordWav(durationMs = 3000, { signal, onStart, onStop } = {}) {
    if (signal?.aborted) {
        throw new DOMException('Recording stopped before it started', 'AbortError');
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('getUserMedia not supported');
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (signal?.aborted) {
        stream.getTracks().forEach(t => t.stop());
        throw new DOMException('Recording stopped before it started', 'AbortError');
    }
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioCtx.createMediaStreamSource(stream);

    const bufferSize = 4096;
    const recorder = audioCtx.createScriptProcessor(bufferSize, 1, 1);
    const recorded = [];
    let recordingLength = 0;

    recorder.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        recorded.push(new Float32Array(input));
        recordingLength += input.length;
    };

    source.connect(recorder);
    recorder.connect(audioCtx.destination);

    onStart?.();
    await new Promise((resolve) => {
        let stopped = false;
        const finish = () => {
            if (stopped) return;
            stopped = true;
            clearTimeout(timer);
            signal?.removeEventListener('abort', finish);
            resolve();
        };
        const timer = setTimeout(finish, durationMs);
        if (signal?.aborted) finish();
        else signal?.addEventListener('abort', finish, { once: true });
    });
    onStop?.();

    // stop nodes and tracks
    recorder.disconnect();
    try { source.disconnect(); } catch (e) {}
    stream.getTracks().forEach(t => t.stop());
    await audioCtx.close();

    // assemble Float32Array
    const resultBuffer = new Float32Array(recordingLength);
    let offset = 0;
    for (const chunk of recorded) {
        resultBuffer.set(chunk, offset);
        offset += chunk.length;
    }

    // create AudioBuffer then resample to 16k
    const originalRate = audioCtx.sampleRate;
    if (recordingLength < originalRate * 0.2) {
        throw new Error('Recording was too short');
    }
    const offlineCtx = new OfflineAudioContext(1, Math.ceil(resultBuffer.length * 16000 / originalRate), 16000);
    const buffer = offlineCtx.createBuffer(1, resultBuffer.length, originalRate);
    buffer.getChannelData(0).set(resultBuffer);
    const src = offlineCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(offlineCtx.destination);
    src.start(0);
    const rendered = await offlineCtx.startRendering();

    const float32 = rendered.getChannelData(0);

    // convert to 16-bit PCM
    const wavBuffer = encodeWAV(float32, 16000);
    const blob = new Blob([wavBuffer], { type: 'audio/wav' });
    return blob;
}

function encodeWAV(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    /* RIFF identifier */ writeString(view, 0, 'RIFF');
    /* file length */ view.setUint32(4, 36 + samples.length * 2, true);
    /* RIFF type */ writeString(view, 8, 'WAVE');
    /* format chunk identifier */ writeString(view, 12, 'fmt ');
    /* format chunk length */ view.setUint32(16, 16, true);
    /* sample format (raw) */ view.setUint16(20, 1, true);
    /* channel count */ view.setUint16(22, 1, true);
    /* sample rate */ view.setUint32(24, sampleRate, true);
    /* byte rate (sampleRate * blockAlign) */ view.setUint32(28, sampleRate * 2, true);
    /* block align (channel count * bytesPerSample) */ view.setUint16(32, 2, true);
    /* bits per sample */ view.setUint16(34, 16, true);
    /* data chunk identifier */ writeString(view, 36, 'data');
    /* data chunk length */ view.setUint32(40, samples.length * 2, true);

    // write the PCM samples
    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
        const s = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    return view;
}

function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}

// Text recognition is intentionally not included in the offline practice app.
async function transcribeBlob(blob) {
    throw new Error('Offline mode does not perform word recognition');
}

async function toJyutping(text) {
    return '';
}

// High-level helper for recording playback only; no text or Jyutping detection.
async function recordAndTranscribe({ durationMs = 3000, signal, onStart, onStop } = {}) {
    let blob;

    // prefer a provided record() function (compatibility)
    if (window.record && typeof window.record === 'function') {
        // assume window.record returns a Blob or Promise<Blob>
        onStart?.();
        try {
            blob = await window.record(durationMs, signal);
        } finally {
            onStop?.();
        }
    } else {
        blob = await recordWav(durationMs, { signal, onStart, onStop });
    }

    if (!blob) throw new Error('No audio captured');
    return { text: '', jyutping: '', blob };
}

// Expose functions
window.recorder = {
    recordWav,
    recordAndTranscribe,
    transcribeBlob,
    toJyutping
};
