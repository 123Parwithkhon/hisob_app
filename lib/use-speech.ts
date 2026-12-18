"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface RecognitionAlt {
  transcript: string;
}
interface RecognitionEvent {
  results: ArrayLike<ArrayLike<RecognitionAlt>>;
}
interface RecognitionErrorEvent {
  error: string;
}
interface RecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => RecognitionInstance;

function getCtor(): RecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed":
    "Нет доступа к микрофону. Разреши его в браузере (нужен https или localhost).",
  "service-not-allowed": "Распознавание речи недоступно в этом браузере.",
  "no-speech": "Не расслышал. Попробуй ещё раз.",
  "audio-capture": "Микрофон не найден.",
  network: "Нет интернета: распознавание речи работает через сеть.",
};

export function useSpeech() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<RecognitionInstance | null>(null);

  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => ref.current?.stop();
  }, []);

  const start = useCallback((onText: (text: string) => void) => {
    const Ctor = getCtor();
    if (!Ctor) return;
    setError(null);

    const rec = new Ctor();
    rec.lang = "ru-RU";
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript ?? "";
      if (text.trim()) onText(text.trim());
    };
    rec.onerror = (e) => setError(ERRORS[e.error] ?? `Ошибка микрофона: ${e.error}`);
    rec.onend = () => setListening(false);

    ref.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, []);

  const stop = useCallback(() => ref.current?.stop(), []);

  return { supported, listening, error, start, stop };
}