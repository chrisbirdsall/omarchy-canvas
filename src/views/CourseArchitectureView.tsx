import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  FileText,
  FolderOpen,
  Layers,
  Plus,
  Save,
  Upload,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import { Modal } from "../components/Common/Modal";
import type { ModuleItem } from "../types/canvas";

type ArchTab = "modules" | "assignments" | "pages" | "files";

export const CourseArchitectureView: React.FC = () => {
  const { workspace, service, activeProfileId, refreshWorkspace, openSpeedGrader, notify } = useApp();
  const [tab, setTab] = useState<ArchTab>("modules");

  // Module modals
  const [newModOpen, setNewModOpen] = useState(false);
  const [modName, setModName] = useState("");
  const [modUnlock, setModUnlock] = useState("");
  const [addItemModuleId, setAddItemModuleId] = useState<number | null>(null);
  const [itemTitle, setItemTitle] = useState("");
  const [itemType, setItemType] = useState<ModuleItem["type"]>("ExternalUrl");
  const [itemUrl, setItemUrl] = useState("");

  // Assignment create modal
  const [newAssignOpen, setNewAssignOpen] = useState(false);
  const [aName, setAName] = useState("");
  const [aPoints, setAPoints] = useState("100");
  const [aDue, setADue] = useState("");
  const [aGroupId, setAGroupId] = useState("");
  const [aDesc, setADesc] = useState("");
  const [aPublished, setAPublished] = useState(true);

  // Page & Syllabus state
  const [selectedPageUrl, setSelectedPageUrl] = useState<string>("__syllabus__");
  const [pageTitle, setPageTitle] = useState("");
  const [pageBody, setPageBody] = useState("");
  const [pagePublished, setPagePublished] = useState(true);
  const [pageInitializedFor, setPageInitializedFor] = useState<string>("");

  // File upload folder
  const [uploadFolder, setUploadFolder] = useState("/Lectures");

  if (!workspace) {
    return <div className="view-scroll"><div className="empty-state">No course loaded.</div></div>;
  }

  // Sync page/syllabus editor when selection changes
  const syncKey = `${workspace.course.id}:${selectedPageUrl}`;
  if (pageInitializedFor !== syncKey) {
    setPageInitializedFor(syncKey);
    if (selectedPageUrl === "__syllabus__") {
      setPageTitle("Course Syllabus");
      setPageBody(workspace.course.syllabus_body ?? "");
      setPagePublished(true);
    } else if (selectedPageUrl === "__new__") {
      setPageTitle("");
      setPageBody("<h2>New Page</h2><p></p>");
      setPagePublished(false);
    } else {
      const found = workspace.pages.find((p) => p.url === selectedPageUrl);
      setPageTitle(found?.title ?? "");
      setPageBody(found?.body ?? "");
      setPagePublished(Boolean(found?.published));
    }
  }

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;
    await service.createModule(activeProfileId, workspace.course.id, modName.trim(), modUnlock ? new Date(modUnlock).toISOString() : null);
    await refreshWorkspace();
    setModName("");
    setModUnlock("");
    setNewModOpen(false);
    notify("Module created", "success");
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addItemModuleId || !itemTitle.trim()) return;
    await service.addModuleItem(activeProfileId, workspace.course.id, addItemModuleId, {
      title: itemTitle.trim(),
      type: itemType,
      external_url: itemType === "ExternalUrl" ? itemUrl || "https://example.edu" : undefined,
    });
    await refreshWorkspace();
    setItemTitle("");
    setItemUrl("");
    setAddItemModuleId(null);
    notify("Added item to module", "success");
  };

  const toggleModulePublish = async (moduleId: number, current: boolean) => {
    await service.bulkPublish(activeProfileId, workspace.course.id, [
      { kind: "module", id: String(moduleId), published: !current },
    ]);
    await refreshWorkspace();
    notify(!current ? "Module published" : "Module unpublished", "info");
  };

  const toggleAssignmentPublish = async (assignmentId: number, current: boolean) => {
    await service.updateAssignment(activeProfileId, workspace.course.id, assignmentId, { published: !current });
    await refreshWorkspace();
    notify(!current ? "Assignment published" : "Assignment unpublished", "info");
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aName.trim()) return;
    await service.createAssignment(activeProfileId, workspace.course.id, {
      name: aName.trim(),
      points_possible: Number(aPoints) || 100,
      due_at: aDue ? new Date(aDue).toISOString() : null,
      assignment_group_id: Number(aGroupId) || workspace.assignmentGroups[0]?.id,
      description: aDesc || "<p>Assignment instructions.</p>",
      published: aPublished,
      submission_types: ["online_upload", "online_text_entry"],
    });
    await refreshWorkspace();
    setAName("");
    setADesc("");
    setNewAssignOpen(false);
    notify("Assignment created", "success");
  };

  const handleSavePageOrSyllabus = async () => {
    if (selectedPageUrl === "__syllabus__") {
      await service.updateCourseSettings(activeProfileId, workspace.course.id, { syllabus_body: pageBody });
      await refreshWorkspace();
      notify("Course syllabus updated", "success");
    } else {
      const saved = await service.savePage(activeProfileId, workspace.course.id, {
        url: selectedPageUrl === "__new__" ? undefined : selectedPageUrl,
        title: pageTitle || "Untitled Page",
        body: pageBody,
        published: pagePublished,
      });
      await refreshWorkspace();
      setSelectedPageUrl(saved.url);
      setPageInitializedFor(`${workspace.course.id}:${saved.url}`);
      notify(`Saved page "${saved.title}"`, "success");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await service.uploadFile(activeProfileId, workspace.course.id, file, uploadFolder);
      await refreshWorkspace();
      notify(`Uploaded ${file.name} to ${uploadFolder}`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      e.target.value = "";
    }
  };

  const totalWeight = workspace.assignmentGroups.reduce((sum, g) => sum + g.group_weight, 0);

  return (
    <div className="view-scroll">
      <div className="view-header">
        <div>
          <h1>Course Architecture</h1>
          <div className="view-subtitle">
            Unified editor for Modules, Assignments &amp; Weights, Pages, Syllabus, and Course Files.
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "modules" ? "active" : ""}`} onClick={() => setTab("modules")}>
            <Layers size={13} /> Modules ({workspace.modules.length})
          </button>
          <button className={`tab ${tab === "assignments" ? "active" : ""}`} onClick={() => setTab("assignments")}>
            <BookOpen size={13} /> Assignments ({workspace.assignments.length})
          </button>
          <button className={`tab ${tab === "pages" ? "active" : ""}`} onClick={() => setTab("pages")}>
            <FileText size={13} /> Pages &amp; Syllabus
          </button>
          <button className={`tab ${tab === "files" ? "active" : ""}`} onClick={() => setTab("files")}>
            <FolderOpen size={13} /> Files ({workspace.files.length})
          </button>
        </div>
      </div>

      {tab === "modules" && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row-between">
            <span className="field-hint">
              Reorder items with arrows, toggle publish state inline, or add items without leaving the tree.
            </span>
            <button className="btn btn-primary" onClick={() => setNewModOpen(true)}>
              <Plus size={14} /> New Module
            </button>
          </div>

          {workspace.modules.map((mod) => (
            <div key={mod.id} className="panel">
              <div className="panel-header">
                <div className="row">
                  <button
                    className="btn-ghost"
                    title="Toggle module publish state"
                    onClick={() => toggleModulePublish(mod.id, mod.published)}
                    style={{ color: mod.published ? "var(--om-green)" : "var(--text-muted)" }}
                  >
                    {mod.published ? <CheckCircle2 size={16} /> : <CircleDashed size={16} />}
                  </button>
                  <strong>{mod.name}</strong>
                  <span className="badge">{mod.items.length} items</span>
                  {mod.require_sequential_progress && <span className="badge badge-cyan">Sequential</span>}
                  {mod.unlock_at && (
                    <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      Unlocks {new Date(mod.unlock_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <div className="row">
                  <button className="btn btn-sm" onClick={() => setAddItemModuleId(mod.id)}>
                    <Plus size={12} /> Add Item
                  </button>
                </div>
              </div>
              <div>
                {mod.items.length === 0 ? (
                  <div style={{ padding: "14px 16px", color: "var(--text-muted)", fontSize: 12.5 }}>
                    No items in this module yet.
                  </div>
                ) : (
                  mod.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="row-between"
                      style={{
                        padding: "8px 14px",
                        borderBottom: idx < mod.items.length - 1 ? "1px solid var(--border-subtle)" : "none",
                      }}
                    >
                      <div className="row">
                        <span className="badge" style={{ minWidth: 78, justifyContent: "center" }}>
                          {item.type}
                        </span>
                        <span style={{ fontWeight: 500 }}>{item.title}</span>
                        {!item.published && <span className="badge">Draft</span>}
                        {item.completion_requirement && (
                          <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            · {item.completion_requirement.type.replace("_", " ")}
                          </span>
                        )}
                      </div>
                      <div className="row">
                        {item.type === "Assignment" && item.content_id && (
                          <button className="btn btn-sm btn-ghost" onClick={() => openSpeedGrader(item.content_id)}>
                            Grade
                          </button>
                        )}
                        <button
                          className="btn btn-sm btn-icon btn-ghost"
                          disabled={idx === 0}
                          onClick={async () => {
                            await service.reorderModuleItem(activeProfileId, workspace.course.id, mod.id, item.id, "up");
                            await refreshWorkspace();
                          }}
                          title="Move up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          className="btn btn-sm btn-icon btn-ghost"
                          disabled={idx === mod.items.length - 1}
                          onClick={async () => {
                            await service.reorderModuleItem(activeProfileId, workspace.course.id, mod.id, item.id, "down");
                            await refreshWorkspace();
                          }}
                          title="Move down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "assignments" && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="row-between">
            <div className="row" style={{ flexWrap: "wrap" }}>
              {workspace.assignmentGroups.map((g) => (
                <span key={g.id} className="badge badge-accent">
                  {g.name}: {g.group_weight}%
                  {g.rules?.drop_lowest ? ` (drop ${g.rules.drop_lowest})` : ""}
                </span>
              ))}
              <span className={`badge ${totalWeight === 100 ? "badge-green" : "badge-yellow"}`}>
                Sum: {totalWeight}%
              </span>
            </div>
            <button className="btn btn-primary" onClick={() => setNewAssignOpen(true)}>
              <Plus size={14} /> New Assignment
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>State</th>
                  <th>Assignment</th>
                  <th>Group</th>
                  <th>Points</th>
                  <th>Due Date</th>
                  <th>Overrides</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {workspace.assignments.map((a) => {
                  const grp = workspace.assignmentGroups.find((g) => g.id === a.assignment_group_id);
                  return (
                    <tr key={a.id}>
                      <td>
                        <button
                          className="btn-ghost"
                          onClick={() => toggleAssignmentPublish(a.id, a.published)}
                          style={{ color: a.published ? "var(--om-green)" : "var(--text-muted)" }}
                          title="Toggle published"
                        >
                          {a.published ? <CheckCircle2 size={16} /> : <CircleDashed size={16} />}
                        </button>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{a.name}</div>
                        <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {a.submission_types.join(", ")}
                        </div>
                      </td>
                      <td>{grp?.name ?? "—"}</td>
                      <td className="mono">{a.points_possible}</td>
                      <td className="mono" style={{ fontSize: 11.5 }}>
                        {a.due_at ? new Date(a.due_at).toLocaleString() : "—"}
                      </td>
                      <td>
                        {a.overrides && a.overrides.length > 0 ? (
                          <span className="badge badge-cyan">{a.overrides.length} override</span>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>None</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button className="btn btn-sm" onClick={() => openSpeedGrader(a.id)}>
                          SpeedGrade
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "pages" && (
        <div className="grid-2" style={{ gridTemplateColumns: "260px 1fr", alignItems: "start" }}>
          <div className="panel">
            <div className="panel-header">
              <strong>Pages &amp; Syllabus</strong>
              <button className="btn btn-sm" onClick={() => setSelectedPageUrl("__new__")}>
                <Plus size={12} /> New
              </button>
            </div>
            <div className="panel-body stack" style={{ gap: 4 }}>
              <button
                className={`nav-item ${selectedPageUrl === "__syllabus__" ? "active" : ""}`}
                onClick={() => setSelectedPageUrl("__syllabus__")}
              >
                <BookOpen size={14} /> Course Syllabus
              </button>
              {workspace.pages.map((p) => (
                <button
                  key={p.url}
                  className={`nav-item ${selectedPageUrl === p.url ? "active" : ""}`}
                  onClick={() => setSelectedPageUrl(p.url)}
                >
                  <FileText size={14} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {p.title}
                  </span>
                  {!p.published && <span className="badge" style={{ marginLeft: "auto" }}>Draft</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="row" style={{ flex: 1 }}>
                <input
                  className="input"
                  style={{ maxWidth: 360, fontWeight: 600 }}
                  disabled={selectedPageUrl === "__syllabus__"}
                  placeholder="Page title..."
                  value={pageTitle}
                  onChange={(e) => setPageTitle(e.target.value)}
                />
                {selectedPageUrl !== "__syllabus__" && (
                  <label className="row" style={{ fontSize: 12, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={pagePublished}
                      onChange={(e) => setPagePublished(e.target.checked)}
                    />
                    <span>Published</span>
                  </label>
                )}
              </div>
              <button className="btn btn-primary" onClick={handleSavePageOrSyllabus}>
                <Save size={13} /> Save to Canvas
              </button>
            </div>
            <div className="panel-body grid-2">
              <div className="field">
                <span className="field-label">HTML Source</span>
                <textarea
                  className="textarea mono"
                  style={{ minHeight: 340, fontSize: 12 }}
                  value={pageBody}
                  onChange={(e) => setPageBody(e.target.value)}
                />
              </div>
              <div className="field">
                <span className="field-label">Live Student Preview</span>
                <div
                  className="prose"
                  style={{
                    minHeight: 340,
                    padding: 14,
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-canvas)",
                  }}
                  dangerouslySetInnerHTML={{ __html: pageBody }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "files" && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row-between panel" style={{ padding: "10px 14px" }}>
            <div className="row">
              <span className="field-label">Target Folder:</span>
              <input
                className="input mono"
                style={{ width: 200 }}
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
              />
            </div>
            <label className="btn btn-primary" style={{ cursor: "pointer" }}>
              <Upload size={14} /> Upload File to Canvas
              <input type="file" style={{ display: "none" }} onChange={handleFileUpload} />
            </label>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Folder</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Visibility</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {workspace.files.map((f) => (
                  <tr key={f.id}>
                    <td className="mono" style={{ fontWeight: 500 }}>{f.display_name}</td>
                    <td className="mono" style={{ color: "var(--text-secondary)" }}>{f.folder_path}</td>
                    <td className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{f.content_type}</td>
                    <td className="mono">{(f.size / 1024).toFixed(1)} KB</td>
                    <td>
                      {f.locked ? (
                        <span className="badge badge-red">Locked</span>
                      ) : f.hidden ? (
                        <span className="badge badge-yellow">Hidden</span>
                      ) : (
                        <span className="badge badge-green">Visible</span>
                      )}
                    </td>
                    <td className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {new Date(f.updated_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Module Modal */}
      <Modal open={newModOpen} onClose={() => setNewModOpen(false)} title="Create Course Module">
        <form className="stack" onSubmit={handleCreateModule}>
          <label className="field">
            <span className="field-label">Module Name</span>
            <input className="input" placeholder="e.g. Week 9: Distributed Consensus" value={modName} onChange={(e) => setModName(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Unlock Date (optional)</span>
            <input className="input mono" type="datetime-local" value={modUnlock} onChange={(e) => setModUnlock(e.target.value)} />
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setNewModOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Module</button>
          </div>
        </form>
      </Modal>

      {/* Add Module Item Modal */}
      <Modal open={addItemModuleId !== null} onClose={() => setAddItemModuleId(null)} title="Add Module Item">
        <form className="stack" onSubmit={handleAddItem}>
          <label className="field">
            <span className="field-label">Item Type</span>
            <select className="select" value={itemType} onChange={(e) => setItemType(e.target.value as ModuleItem["type"])}>
              <option value="ExternalUrl">External URL / Reading</option>
              <option value="SubHeader">Section Sub-Header</option>
              <option value="Page">Wiki Page</option>
              <option value="Assignment">Assignment</option>
              <option value="Discussion">Discussion</option>
              <option value="Quiz">Quiz</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Title</span>
            <input className="input" placeholder="e.g. Paper: In Search of an Understandable Consensus Algorithm" value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} required />
          </label>
          {itemType === "ExternalUrl" && (
            <label className="field">
              <span className="field-label">URL</span>
              <input className="input mono" placeholder="https://raft.github.io/raft.pdf" value={itemUrl} onChange={(e) => setItemUrl(e.target.value)} />
            </label>
          )}
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setAddItemModuleId(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Item</button>
          </div>
        </form>
      </Modal>

      {/* New Assignment Modal */}
      <Modal open={newAssignOpen} onClose={() => setNewAssignOpen(false)} title="Create Assignment">
        <form className="stack" onSubmit={handleCreateAssignment}>
          <label className="field">
            <span className="field-label">Assignment Name</span>
            <input className="input" placeholder="e.g. Lab 4: Raft Log Replication" value={aName} onChange={(e) => setAName(e.target.value)} required />
          </label>
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Points Possible</span>
              <input className="input mono" type="number" value={aPoints} onChange={(e) => setAPoints(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Assignment Group</span>
              <select className="select" value={aGroupId || String(workspace.assignmentGroups[0]?.id ?? "")} onChange={(e) => setAGroupId(e.target.value)}>
                {workspace.assignmentGroups.map((g) => (
                  <option key={g.id} value={String(g.id)}>{g.name} ({g.group_weight}%)</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span className="field-label">Due Date</span>
            <input className="input mono" type="datetime-local" value={aDue} onChange={(e) => setADue(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Description (HTML)</span>
            <textarea className="textarea" placeholder="<p>Describe deliverables and grading criteria...</p>" value={aDesc} onChange={(e) => setADesc(e.target.value)} />
          </label>
          <label className="row" style={{ fontSize: 12.5 }}>
            <input type="checkbox" checked={aPublished} onChange={(e) => setAPublished(e.target.checked)} />
            <span>Publish immediately</span>
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setNewAssignOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Assignment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
