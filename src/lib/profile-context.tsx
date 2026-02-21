"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import type { Profile } from "./types";
import { getAllProfiles, createProfile, getSetting, setSetting } from "./db";

interface ProfileContextValue {
  profiles: Profile[];
  activeProfile: Profile | null;
  isLoading: boolean;
  switchProfile: (id: number) => void;
  addProfile: (name: string) => Promise<Profile>;
  refreshProfiles: () => Promise<Profile[]>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfiles = useCallback(async () => {
    const all = await getAllProfiles();
    setProfiles(all);
    return all;
  }, []);

  // Initialize profiles on mount
  useEffect(() => {
    async function init() {
      try {
        let all = await refreshProfiles();

        // If no profiles exist, create a default one
        if (all.length === 0) {
          const defaultProfile = await createProfile("Default");
          all = [defaultProfile];
          setProfiles(all);
        }

        // Restore last active profile from settings
        const lastActiveId = await getSetting("activeProfileId");
        if (lastActiveId) {
          const found = all.find((p) => p.id === Number(lastActiveId));
          if (found) {
            setActiveProfile(found);
          } else {
            setActiveProfile(all[0]);
          }
        } else {
          setActiveProfile(all[0]);
        }
      } catch {
        // IndexedDB might not be available during SSR
      } finally {
        setIsLoading(false);
      }
    }
    init();
  }, [refreshProfiles]);

  const switchProfile = useCallback(
    (id: number) => {
      const found = profiles.find((p) => p.id === id);
      if (found) {
        setActiveProfile(found);
        setSetting("activeProfileId", String(id));
      }
    },
    [profiles]
  );

  const addProfile = useCallback(
    async (name: string): Promise<Profile> => {
      const profile = await createProfile(name);
      await refreshProfiles();
      return profile;
    },
    [refreshProfiles]
  );

  return (
    <ProfileContext.Provider
      value={{
        profiles,
        activeProfile,
        isLoading,
        switchProfile,
        addProfile,
        refreshProfiles,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used within ProfileProvider");
  return ctx;
}
