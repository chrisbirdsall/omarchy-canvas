import React, { useState } from "react";
import { Check, FlaskConical, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Modal } from "../Common/Modal";
import { useApp } from "../../store/AppContext";
import {
  deleteProfileNative,
  isTauriRuntime,
  saveProfileNative,
  testConnectionNative,
} from "../../lib/tauri";

export const ProfileManagerModal: React.FC = () => {
  const {
    profileModalOpen,
    setProfileModalOpen,
    profiles,
    activeProfileId,
    selectProfile,
    refreshProfiles,
    notify,
  } = useApp();

  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://canvas.instructure.com");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const native = isTauriRuntime();

  const handleTest = async () => {
    setBusy(true);
    setTestResult(null);
    try {
      const profile = await testConnectionNative(baseUrl, token);
      setTestResult(`Connected as ${String(profile.name ?? "Instructor")} (${String(profile.primary_email ?? profile.login_id ?? "verified")})`);
    } catch (err) {
      setTestResult(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = await saveProfileNative({ name, baseUrl, token });
      await refreshProfiles();
      await selectProfile(saved.id);
      setName("");
      setToken("");
      setTestResult(null);
      setProfileModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProfileNative(id);
      await refreshProfiles();
      if (activeProfileId === id) {
        await selectProfile(null);
      }
      notify("Profile removed", "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    }
  };

  return (
    <Modal
      open={profileModalOpen}
      onClose={() => setProfileModalOpen(false)}
      title="Canvas Institutions & Profiles"
      maxWidth={680}
    >
      <div className="panel">
        <div className="panel-header">
          <div className="row">
            <FlaskConical size={15} style={{ color: "var(--om-yellow)" }} />
            <strong>Demo Sandbox Mode</strong>
            {activeProfileId === null && <span className="badge badge-yellow">Active</span>}
          </div>
          <button
            className={`btn btn-sm ${activeProfileId === null ? "btn-primary" : ""}`}
            onClick={() => {
              selectProfile(null);
              setProfileModalOpen(false);
            }}
          >
            {activeProfileId === null ? (
              <>
                <Check size={13} /> Using Demo Data
              </>
            ) : (
              "Switch to Demo Mode"
            )}
          </button>
        </div>
        <div className="panel-body" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          Test every grading, bulk date-shifting, module editing, and API workflow safely against realistic sample college courses (CS 340, DATA 210, HIST 115) without touching live student records.
        </div>
      </div>

      {profiles.length > 0 && (
        <div className="stack">
          <div className="field-label">Saved Institution Profiles</div>
          {profiles.map((p) => (
            <div key={p.id} className="panel" style={{ padding: "10px 12px" }}>
              <div className="row-between">
                <div>
                  <div className="row">
                    <strong>{p.name}</strong>
                    <span className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {p.token_preview}
                    </span>
                    {activeProfileId === p.id && <span className="badge badge-green">Connected</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                    {p.base_url} {p.instructor_name ? `· ${p.instructor_name}` : ""}
                  </div>
                </div>
                <div className="row">
                  <button
                    className={`btn btn-sm ${activeProfileId === p.id ? "btn-primary" : ""}`}
                    onClick={() => {
                      selectProfile(p.id);
                      setProfileModalOpen(false);
                    }}
                  >
                    {activeProfileId === p.id ? "Active" : "Connect"}
                  </button>
                  <button
                    className="btn btn-sm btn-danger btn-icon"
                    onClick={() => handleDelete(p.id)}
                    title="Delete profile"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <form className="panel" onSubmit={handleSave}>
        <div className="panel-header">
          <div className="row">
            <KeyRound size={15} style={{ color: "var(--om-accent)" }} />
            <strong>Add Canvas Institution (Personal Access Token)</strong>
          </div>
          <span className="badge badge-cyan">
            <ShieldCheck size={11} /> Local 0600 Storage
          </span>
        </div>
        <div className="panel-body stack">
          {!native && (
            <div
              style={{
                padding: "9px 11px",
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-yellow-soft)",
                color: "var(--om-yellow)",
                fontSize: 12,
              }}
            >
              Browser preview detected: use <strong>Demo Sandbox Mode</strong> here, or launch the native Tauri binary on Omarchy Linux to connect directly to live Canvas servers with zero CORS limits.
            </div>
          )}
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Institution Label</span>
              <input
                className="input"
                placeholder="e.g. State University Canvas"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Canvas Domain URL</span>
              <input
                className="input mono"
                placeholder="https://canvas.university.edu"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                required
              />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Personal Access Token (PAT)</span>
            <input
              className="input mono"
              type="password"
              placeholder="1074~xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
            <span className="field-hint">
              In Canvas: <strong>Account → Settings → Approved Integrations → + New Access Token</strong>. Stored locally in <code>~/.config/omarchy-canvas/profiles.json</code> (chmod 600) and never leaves your machine except over HTTPS to your Canvas domain.
            </span>
          </label>
          {testResult && (
            <div
              className="mono"
              style={{
                fontSize: 11.5,
                padding: "8px 10px",
                borderRadius: "var(--radius-sm)",
                background: testResult.startsWith("Error") ? "var(--bg-red-soft)" : "var(--bg-green-soft)",
                color: testResult.startsWith("Error") ? "var(--om-red)" : "var(--om-green)",
              }}
            >
              {testResult}
            </div>
          )}
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" disabled={busy || !baseUrl || !token} onClick={handleTest}>
              Test Connection
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !name || !baseUrl || !token}>
              <Plus size={14} /> Verify & Save Profile
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
