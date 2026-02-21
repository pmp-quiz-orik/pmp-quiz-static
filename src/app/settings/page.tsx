"use client";

import { useState, useRef } from "react";
import { useProfile } from "@/lib/profile-context";
import { deleteProfile } from "@/lib/db";
import { exportAllData, importAllData } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BETA_QUESTION_COUNT } from "@/lib/types";
import { Download, Upload, UserPlus, Trash2, AlertTriangle } from "lucide-react";

export default function SettingsPage() {
  const { profiles, activeProfile, addProfile, switchProfile, refreshProfiles } = useProfile();
  const [newProfileName, setNewProfileName] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCreateProfile = async () => {
    const name = newProfileName.trim();
    if (!name) return;
    const profile = await addProfile(name);
    switchProfile(profile.id!);
    setNewProfileName("");
  };

  const handleDeleteProfile = async (id: number) => {
    if (profiles.length <= 1) {
      alert("Cannot delete the last profile.");
      return;
    }
    if (!confirm("Delete this profile and all its data? This cannot be undone.")) return;
    await deleteProfile(id);
    await refreshProfiles();
    if (activeProfile?.id === id) {
      const remaining = profiles.filter((p) => p.id !== id);
      if (remaining.length > 0) switchProfile(remaining[0].id!);
    }
  };

  const handleExport = async () => {
    const json = await exportAllData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pmp-quiz-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importAllData(text);
      await refreshProfiles();
      setImportStatus("Import successful! Reload the page to see updated data.");
    } catch (err) {
      setImportStatus(`Import failed: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-white">Settings</h1>

      {/* Profiles */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profiles</CardTitle>
          <CardDescription>
            Each profile has its own exam history, weakness tracking, and study plan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-3 rounded-lg bg-gray-900 border border-gray-800"
              >
                <div className="flex items-center gap-3">
                  <span className="text-white font-medium">{p.name}</span>
                  {p.id === activeProfile?.id && (
                    <Badge variant="success">Active</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {p.id !== activeProfile?.id && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => switchProfile(p.id!)}
                    >
                      Switch
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteProfile(p.id!)}
                    className="text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="New profile name..."
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateProfile()}
              className="flex-1 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <Button size="sm" onClick={handleCreateProfile} disabled={!newProfileName.trim()}>
              <UserPlus className="h-3.5 w-3.5 mr-1.5" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Export / Import */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data Backup</CardTitle>
          <CardDescription>
            Export all profiles, attempts, and progress to a JSON file. Import to restore.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export All Data
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4 mr-2" />
              Import Data
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImport}
              className="hidden"
            />
          </div>
          {importStatus && (
            <p className={`text-sm ${importStatus.includes("failed") ? "text-red-400" : "text-emerald-400"}`}>
              {importStatus}
            </p>
          )}
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-amber-300/80">
              Importing replaces ALL existing data. Export first as a backup.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">About</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-gray-400">
          <p>PMP Quiz Simulator — Beta v1.0.0</p>
          <p>{BETA_QUESTION_COUNT} questions across 10 chapters, aligned to PMBOK 8.</p>
          <p>All data stored locally in IndexedDB. Nothing is sent to any server.</p>
          <p className="text-xs text-gray-600">
            Full 1,000-question bank in development.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
