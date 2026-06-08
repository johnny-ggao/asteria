import { useCallback, useEffect, useMemo, useState } from "react";
import { conversationsApi } from "../../api/conversations";
import type { ApiClient } from "../../runtime/apiClient";
import { extractPinnedSkillFromEvents } from "./partsToTurnProps";
import type { RunEvent } from "./normalizeRunEvents";

function formatPinError(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) {
    const code = String((err as { code: string }).code);
    if (code === "skill.binding_denied") {
      return "该技能未绑定到当前智能体";
    }
    if (code === "skill.not_found") {
      return "技能不存在";
    }
  }
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: string }).message);
  }
  return "固定技能失败";
}

export interface UseActiveSkillPinResult {
  pinnedSkill: string | null;
  pinError: string | null;
  setPin: (skillName: string) => Promise<void>;
  clearPin: () => Promise<void>;
}

export function useActiveSkillPin(opts: {
  apiClient: ApiClient | null;
  conversationId: string | null;
  runEvents: readonly RunEvent[];
  enabled: boolean;
}): UseActiveSkillPinResult {
  const { apiClient, conversationId, runEvents, enabled } = opts;
  const [loadedPin, setLoadedPin] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  const eventPin = useMemo(
    () => extractPinnedSkillFromEvents(runEvents),
    [runEvents],
  );

  const pinnedSkill = eventPin !== undefined ? eventPin : loadedPin;

  useEffect(() => {
    if (!enabled || !apiClient || !conversationId) {
      setLoadedPin(null);
      setPinError(null);
      return;
    }
    let cancelled = false;
    conversationsApi
      .getActiveSkill(apiClient, conversationId)
      .then((res) => {
        if (!cancelled) {
          setLoadedPin(res.skillName ?? null);
          setPinError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {setLoadedPin(null);}
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, apiClient, conversationId]);

  const setPin = useCallback(
    async (skillName: string) => {
      if (!apiClient || !conversationId) {return;}
      setPinError(null);
      try {
        const res = await conversationsApi.setActiveSkill(apiClient, conversationId, {
          skillName,
        });
        setLoadedPin(res.skillName ?? skillName);
      } catch (err) {
        setPinError(formatPinError(err));
        throw err;
      }
    },
    [apiClient, conversationId],
  );

  const clearPin = useCallback(async () => {
    if (!apiClient || !conversationId) {return;}
    setPinError(null);
    try {
      await conversationsApi.setActiveSkill(apiClient, conversationId, { skillName: null });
      setLoadedPin(null);
    } catch (err) {
      setPinError(formatPinError(err));
      throw err;
    }
  }, [apiClient, conversationId]);

  return { pinnedSkill, pinError, setPin, clearPin };
}
