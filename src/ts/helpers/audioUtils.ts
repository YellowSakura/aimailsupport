/**
 * Decodes a base64 string, the format in which the LLM services return audio.
 */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(atob(base64), char => char.charCodeAt(0))
}

/**
 * Adds the WAV header to raw PCM audio (mono, 16 bit, little-endian), which
 * could not be played without it.
 *
 * @param chunks - The pieces of PCM audio, in playback order.
 * @param sampleRate - The sample rate of the audio, in Hz.
 *
 * @returns The WAV file.
 */
export function pcmToWav(chunks: Uint8Array<ArrayBuffer>[], sampleRate: number): Blob {
    const dataLength = chunks.reduce((total, chunk) => total + chunk.length, 0)

    const header = new Uint32Array([
        0x46464952, 36 + dataLength, 0x45564157, // "RIFF", file size, "WAVE"
        0x20746d66, 16, // "fmt ", block size
        0x00010001, // PCM format, 1 channel
        sampleRate, sampleRate * 2, // Bytes per second
        0x00100002, // 2 bytes per sample, 16 bit
        0x61746164, dataLength // "data", audio size
    ])

    return new Blob([header, ...chunks], { type: 'audio/wav' })
}
