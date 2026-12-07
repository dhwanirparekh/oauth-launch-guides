"use client";
import { useEffect, useState } from "react";
import type { DeveloperProfile } from "./types";

const KEY = "olg.profile.v1";

// Simulated profile for the take-home. In Composio this would come from the account:
// experience level from onboarding, past integrations from existing auth configs.
export const DEFAULT_PROFILE: DeveloperProfile = {
  name: "Demo developer",
  level: "some",
  pastIntegrations: ["slack", "github"],
  simulated: true,
};

export function useProfile(): [DeveloperProfile, (p: DeveloperProfile) => void] {
  const [profile, setProfile] = useState<DeveloperProfile>(DEFAULT_PROFILE);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(raw) });
    } catch {}
  }, []);
  const update = (p: DeveloperProfile) => {
    setProfile(p);
    localStorage.setItem(KEY, JSON.stringify(p));
  };
  return [profile, update];
}

export const LEVEL_LABEL: Record<DeveloperProfile["level"], string> = {
  new: "New to OAuth",
  some: "Built a few integrations",
  expert: "OAuth expert",
};
