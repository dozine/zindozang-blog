"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { postRecoverySchema } from "@/lib/zod/postRecovery";
import type { DraftContent } from "@/types/api/draft";

interface UsePostRecoveryOptions {
  account: string;
  target: "new" | `edit:${string}` | `draft:${string}`;
  enabled: boolean;
  initialContent: DraftContent;
  content: DraftContent;
  serverUpdatedAt?: string | null;
  /** Preserve the editor when its server draft has been deleted. */
  replacementContent?: DraftContent | null;
  onRestore: Dispatch<DraftContent>;
}

const serializeRecoveryContent = (content: DraftContent) =>
  JSON.stringify(postRecoverySchema.shape.content.parse(content));

const recoveryKey = (account: string, target: string) =>
  `blog:post-recovery:v1:${account}:${target}`;
const legacyKey = (key: string) => key.replace("blog:post-recovery:", "blog:post-draft:");

export function usePostRecovery({
  account,
  target,
  enabled,
  initialContent,
  content,
  serverUpdatedAt,
  replacementContent,
  onRestore,
}: UsePostRecoveryOptions) {
  const postRecoveryKey = recoveryKey(account, target);
  const [postRecoveryReady, setPostRecoveryReady] = useState<string | null>(null);
  const [postRecoveryMessage, setPostRecoveryMessage] = useState("");
  const [showRecoveryToast, setShowRecoveryToast] = useState(false);
  const savedSuccessfully = useRef(false);
  const baseline = useRef("");
  const lastPersisted = useRef("");
  const serializedPostRecovery = serializeRecoveryContent(content);
  // State lets a successful draft save update dirty state even if content is unchanged.
  const [savedContent, setSavedContent] = useState("");
  const hasChanges =
    postRecoveryReady === postRecoveryKey && serializedPostRecovery !== savedContent;

  const dismissRecoveryToast = useCallback(() => setShowRecoveryToast(false), []);
  useEffect(() => {
    if (!showRecoveryToast) return;
    const timer = window.setTimeout(dismissRecoveryToast, 4000);
    return () => window.clearTimeout(timer);
  }, [showRecoveryToast, dismissRecoveryToast]);

  useEffect(() => {
    if (!enabled || postRecoveryReady === postRecoveryKey) return;
    baseline.current = serializeRecoveryContent(initialContent);
    savedSuccessfully.current = false;
    const detached = replacementContent;
    let restored = detached ?? initialContent;
    if (detached) setPostRecoveryMessage("");
    if (!detached)
      try {
        const previousKey = legacyKey(postRecoveryKey);
        const stored = localStorage.getItem(postRecoveryKey) ?? localStorage.getItem(previousKey);
        if (stored) {
          const parsed = postRecoverySchema.safeParse(JSON.parse(stored));
          if (
            parsed.success &&
            (!serverUpdatedAt || Date.parse(parsed.data.savedAt) > Date.parse(serverUpdatedAt))
          ) {
            restored = parsed.data.content;
            // 기존 이름으로 보관한 내용도 손실 없이 새 키로 옮긴다.
            localStorage.setItem(postRecoveryKey, stored);
            localStorage.removeItem(previousKey);
            setShowRecoveryToast(true);
            setPostRecoveryMessage("");
          } else if (!parsed.success) {
            setPostRecoveryMessage("기존 자동 복구 데이터를 읽을 수 없습니다.");
          }
        } else {
          setPostRecoveryMessage("");
        }
      } catch {
        setPostRecoveryMessage(
          "자동 복구 데이터를 읽을 수 없습니다. 브라우저 저장소를 확인해주세요."
        );
      }
    lastPersisted.current = serializeRecoveryContent(detached ? initialContent : restored);
    setSavedContent(baseline.current);
    onRestore(restored);
    setPostRecoveryReady(postRecoveryKey);
  }, [
    enabled,
    postRecoveryReady,
    postRecoveryKey,
    initialContent,
    replacementContent,
    serverUpdatedAt,
    onRestore,
  ]);

  useEffect(() => {
    if (!enabled || postRecoveryReady !== postRecoveryKey || savedSuccessfully.current) return;
    if (serializedPostRecovery === lastPersisted.current) return;
    try {
      if (serializedPostRecovery === baseline.current) {
        localStorage.removeItem(postRecoveryKey);
        lastPersisted.current = serializedPostRecovery;
        setPostRecoveryMessage("");
        return;
      }
      localStorage.setItem(
        postRecoveryKey,
        JSON.stringify({
          version: 1,
          savedAt: new Date().toISOString(),
          content: JSON.parse(serializedPostRecovery),
        })
      );
      lastPersisted.current = serializedPostRecovery;
      setPostRecoveryMessage("");
    } catch {
      setPostRecoveryMessage("자동 보관에 실패했습니다. 브라우저 저장 공간과 설정을 확인해주세요.");
    }
  }, [enabled, postRecoveryKey, postRecoveryReady, serializedPostRecovery]);

  useEffect(() => {
    if (postRecoveryReady !== postRecoveryKey || !hasChanges) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (savedSuccessfully.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [postRecoveryReady, postRecoveryKey, serializedPostRecovery, hasChanges]);

  const markDraftSaved = useCallback(
    (saved: DraftContent) => {
      baseline.current = serializeRecoveryContent(saved);
      setSavedContent(baseline.current);
      try {
        localStorage.removeItem(postRecoveryKey);
      } catch {
        // The server save succeeded; recovery cleanup is best effort.
      }
    },
    [postRecoveryKey]
  );

  const clearAfterPublish = useCallback(() => {
    savedSuccessfully.current = true;
    try {
      localStorage.removeItem(postRecoveryKey);
    } catch {
      // Publishing succeeded; navigation must continue.
    }
  }, [postRecoveryKey]);

  const removeDraftRecovery = useCallback(
    (id: string) => {
      const key = recoveryKey(account, `draft:${id}`);
      try {
        localStorage.removeItem(key);
        localStorage.removeItem(legacyKey(key));
      } catch {
        // The draft was deleted; recovery cleanup is best effort.
      }
    },
    [account]
  );

  return {
    message: postRecoveryMessage,
    showRecoveryToast,
    dismissRecoveryToast,
    hasChanges,
    markDraftSaved,
    clearAfterPublish,
    removeDraftRecovery,
  };
}
