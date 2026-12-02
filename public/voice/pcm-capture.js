// VARK Voice · AudioWorklet que convierte el micrófono a PCM s16le mono a 16 kHz, en tramas de 100 ms.
// El audio solo viaja a Cartesia por el WebSocket de la sesión; no se guarda en ningún lado.
class VarkPcmCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.target = options.processorOptions.targetRate;
    this.ratio = sampleRate / this.target;
    this.frame = Math.round(this.target / 10);
    this.out = new Int16Array(this.frame);
    this.filled = 0;
    this.position = 0;
    this.sum = 0;
    this.count = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.sum += channel[i];
      this.count++;
      this.position++;
      if (this.position < this.ratio) continue;
      this.position -= this.ratio;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = 0;
      this.count = 0;
      this.out[this.filled++] = value < 0 ? value * 0x8000 : value * 0x7fff;
      if (this.filled === this.frame) {
        this.port.postMessage(this.out.buffer, [this.out.buffer]);
        this.out = new Int16Array(this.frame);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("vark-pcm-capture", VarkPcmCapture);
