"use client";

import type { SseFrame } from "@starter/api-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "../lib/api";

export interface UseSseStreamOptions {
  onFrame: (frame: SseFrame) => void;
  onError?: (error: unknown) => void;
  onFinally?: () => void;
}

export interface SseStreamController {
  start: (path: string, body: unknown) => void;
  stop: () => void;
  isStreaming: boolean;
}

/**
 * 通用 SSE 流 Hook：包裹 apiClient.streamSse（复用跨 chunk 帧解析与 401 单飞刷新），
 * 暴露 start/stop 与 isStreaming；stop() 触发 AbortSignal 让后端立即止损。
 */
export function useSseStream(options: UseSseStreamOptions): SseStreamController {
  const controllerRef = useRef<AbortController | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stop = useCallback(() => {
    const active = controllerRef.current;
    controllerRef.current = null;
    active?.abort();
    setIsStreaming(false);
  }, []);

  const start = useCallback((path: string, body: unknown) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsStreaming(true);
    apiClient
      .streamSse(path, body, {
        method: "POST",
        signal: controller.signal,
        onFrame: (frame) => optionsRef.current.onFrame(frame),
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        optionsRef.current.onError?.(error);
      })
      .finally(() => {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setIsStreaming(false);
        }
        optionsRef.current.onFinally?.();
      });
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { start, stop, isStreaming };
}
