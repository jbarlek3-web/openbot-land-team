/* Forwards mono microphone frames to the main thread for PCM16 encoding. */
class Pcm16Capture extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel && channel.length > 0) this.port.postMessage(channel.slice(0));
    return true;
  }
}

registerProcessor("pcm16-capture", Pcm16Capture);
