"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Mic, MicOff, PhoneOff, Save } from "lucide-react";
import { saveVoiceNoteAction } from "@/features/messages/messages.actions";
import { downsampleTo24k, decodePcm16Base64, encodePcm16Base64, TARGET_SAMPLE_RATE } from "@/features/voice/audio";
import { buttonClass, secondaryButtonClass } from "@/components/ui/form";
import { cn } from "@/lib/utils";

interface SessionInfo {
  token: string;
  expiresAt: string | null;
  model: string;
  voice: string;
}

const INSTRUCTIONS =
  "You are the Shadow Solutions in-app voice assistant for J. Barlek, an independent Central Pennsylvania land sourcing operator. Keep answers short and practical. You cannot contact anyone, quote prices, sign, spend, or publish anything; if asked, remind him that those steps need his explicit approval of the exact action. Never present Shadow Solutions as Mission Land Company. If a fact is unverified, say so.";

const MAX_TRANSCRIPT = 20_000;
const STATUS_LABEL = {
  idle: "Not connected",
  connecting: "Connecting…",
  live: "Live",
  error: "Error",
} as const;

type Status = keyof typeof STATUS_LABEL;

export function VoiceSession({ threadId }: { threadId: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [talking, setTalking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [saving, startSaving] = useTransition();

  const socket = useRef<WebSocket | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const media = useRef<MediaStream | null>(null);
  const playhead = useRef(0);
  const talkingRef = useRef(false);
  const transcriptRef = useRef("");
  const startedAt = useRef(0);

  function appendTranscript(text: string) {
    transcriptRef.current = (transcriptRef.current + text).slice(0, MAX_TRANSCRIPT);
    setTranscript(transcriptRef.current);
  }

  function queueAudio(base64: string) {
    const context = audioContext.current;
    if (!context) return;
    const samples = decodePcm16Base64(base64);
    const buffer = context.createBuffer(1, samples.length, TARGET_SAMPLE_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) channel[i] = (samples[i] ?? 0) / 0x8000;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    const startAt = Math.max(context.currentTime, playhead.current);
    source.start(startAt);
    playhead.current = startAt + buffer.duration;
  }

  function teardown() {
    talkingRef.current = false;
    setTalking(false);
    socket.current?.close();
    socket.current = null;
    media.current?.getTracks().forEach((track) => track.stop());
    media.current = null;
    void audioContext.current?.close();
    audioContext.current = null;
    playhead.current = 0;
  }

  useEffect(() => teardown, []);

  async function start() {
    setStatus("connecting");
    setError(null);
    try {
      const response = await fetch("/api/voice/session", { method: "POST" });
      const info = (await response.json()) as SessionInfo & { error?: string };
      if (!response.ok) throw new Error(info.error ?? "Voice session could not start.");

      const ws = new WebSocket(`wss://api.x.ai/v1/realtime?model=${encodeURIComponent(info.model)}`, [
        `xai-client-secret.${info.token}`,
      ]);
      socket.current = ws;

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Voice connection timed out.")), 10_000);
        ws.onopen = () => {
          clearTimeout(timer);
          resolve();
        };
        ws.onerror = () => {
          clearTimeout(timer);
          reject(new Error("The voice connection failed."));
        };
      });

      ws.onmessage = (event: MessageEvent<string>) => {
        try {
          const message = JSON.parse(event.data) as {
            type?: string;
            delta?: string;
            error?: { message?: string };
          };
          if (message.type === "response.output_audio.delta" && message.delta) queueAudio(message.delta);
          if (message.type === "response.output_audio_transcript.delta" && message.delta) appendTranscript(message.delta);
          if (message.type === "error") setError(message.error?.message ?? "The voice service reported an error.");
        } catch {
          // Ignore frames that are not JSON.
        }
      };

      ws.send(
        JSON.stringify({
          type: "session.update",
          session: {
            voice: info.voice,
            instructions: INSTRUCTIONS,
            turn_detection: { type: "server_vad" },
            reasoning: { effort: "none" },
            input_audio_format: "pcm16",
            output_audio_format: "pcm16",
          },
        }),
      );

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
      media.current = stream;
      stream.getAudioTracks().forEach((track) => (track.enabled = false));

      const context = new AudioContext({ sampleRate: TARGET_SAMPLE_RATE });
      audioContext.current = context;
      await context.audioWorklet.addModule("/voice/pcm-worklet.js");
      const source = context.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(context, "pcm16-capture");
      node.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (!talkingRef.current || ws.readyState !== WebSocket.OPEN) return;
        const samples = downsampleTo24k(event.data, context.sampleRate);
        ws.send(JSON.stringify({ type: "input_audio_buffer.append", audio: encodePcm16Base64(samples) }));
      };
      const mute = context.createGain();
      mute.gain.value = 0;
      source.connect(node);
      node.connect(mute);
      mute.connect(context.destination);

      startedAt.current = Date.now();
      setStatus("live");
    } catch (cause) {
      teardown();
      setStatus("error");
      setError(cause instanceof Error ? cause.message : "Voice session failed.");
    }
  }

  function stop() {
    teardown();
    setStatus("idle");
  }

  function setMic(on: boolean) {
    talkingRef.current = on;
    setTalking(on);
    media.current?.getAudioTracks().forEach((track) => (track.enabled = on));
  }

  function save() {
    const text = transcriptRef.current.trim();
    if (!text) return;
    const data = new FormData();
    data.set("threadId", threadId);
    data.set("transcript", text);
    data.set("durationSeconds", String(Math.max(0, Math.round((Date.now() - startedAt.current) / 1000))));
    data.set("redirectTo", `/messages?thread=${encodeURIComponent(threadId)}`);
    startSaving(async () => {
      await saveVoiceNoteAction(data);
    });
  }

  return (
    <div className="mt-4 rounded-md border border-line bg-panel/50 px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="eyebrow">Grok voice</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
              status === "live"
                ? "border-forest-300 bg-forest-50 text-forest-800"
                : status === "error"
                  ? "border-clay/40 bg-clay/5 text-rust"
                  : "border-line bg-parchment/60 text-ink-soft",
            )}
          >
            {status === "connecting" ? <Loader2 className="size-3 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
            {STATUS_LABEL[status]}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {status === "live" ? (
            <>
              <button
                type="button"
                className={cn(buttonClass, "select-none", talking && "bg-clay hover:bg-clay")}
                onPointerDown={() => setMic(true)}
                onPointerUp={() => setMic(false)}
                onPointerLeave={() => setMic(false)}
                onPointerCancel={() => setMic(false)}
              >
                {talking ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
                {talking ? "Talking — release to stop" : "Hold to talk"}
              </button>
              <button type="button" className={secondaryButtonClass} onClick={stop}>
                <PhoneOff className="size-3.5" /> End
              </button>
            </>
          ) : (
            <button type="button" className={buttonClass} onClick={start} disabled={status === "connecting"}>
              <Mic className="size-3.5" /> Start voice session
            </button>
          )}
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-5 text-ink-faint">
        Browser push-to-talk over an ephemeral xAI token (server-side key, no tools). Only the assistant transcript is
        captured; audio is never stored. 5-minute token; the session ends when you close it.
      </p>

      {error ? (
        <p role="alert" className="mt-2 rounded-md border border-clay/40 bg-clay/5 px-3 py-2 text-[12px] text-rust">
          {error}
        </p>
      ) : null}

      {transcript ? (
        <div className="mt-2">
          <div className="eyebrow mb-1">Transcript</div>
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-parchment/40 px-3 py-2 text-[12px] leading-5 text-ink">
            {transcript}
          </p>
          <button type="button" className={cn(secondaryButtonClass, "mt-2")} onClick={save} disabled={saving}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            Save transcript to thread
          </button>
        </div>
      ) : null}
    </div>
  );
}
