/**
 * ProjectPickerButton — bottom-left composer button for selecting the
 * conversation working directory via the native Tauri folder dialog.
 *
 * Click opens @tauri-apps/plugin-dialog directly (no intermediate dropdown).
 *   - workingDirectory !== null → basename + is-on + title=完整路径   (D-03)
 *   - none selected → 文案 "选择工作目录"                                (D-02)
 *   - locked === true → button disabled + tooltip                      (D-04 / D-18)
 *   - in-flight guard: re-click while dialog pending is a no-op        (Phase 7 GAP-3 同类)
 *
 * Legacy `project` / `recentProjects` / `onChangeProject` props remain on the
 * interface for Composer call-site compatibility (FileExplorer demo rail) but
 * are not rendered by this control.
 */

import { useCallback, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";

interface RecentProject {
  id: string;
  label: string;
  meta: string;
}

interface ProjectPickerButtonProps {
  project: string | null;
  recentProjects: RecentProject[];
  onChangeProject: (id: string | null) => void;
  /** Absolute path of the conversation working directory; null = not selected (D-02). */
  workingDirectory: string | null;
  /** When true, the button is disabled (D-04 / D-18). */
  locked: boolean;
  /** Called with the absolute path returned by the Tauri dialog (D-05). */
  onPickWorkspace: (absPath: string) => void;
}

function FolderIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
    </svg>
  );
}

function basenameOf(absPath: string): string {
  const segs = absPath.split("/").filter(Boolean);
  return segs.length > 0 ? (segs[segs.length - 1] as string) : absPath;
}

export function ProjectPickerButton({
  workingDirectory,
  locked,
  onPickWorkspace,
}: ProjectPickerButtonProps) {
  const [pickInFlight, setPickInFlight] = useState(false);

  const wd = workingDirectory == null ? null : workingDirectory;
  const hasWorkspace = wd !== null;

  const buttonText = hasWorkspace ? basenameOf(wd as string) : "选择工作目录";

  let buttonTitle: string;
  if (locked) {
    buttonTitle = "会话开始后工作目录不可更改";
  } else if (hasWorkspace) {
    buttonTitle = wd as string;
  } else {
    buttonTitle = "选择工作目录";
  }

  const handlePickWorkspace = useCallback(async () => {
    if (pickInFlight || locked) {return;}
    setPickInFlight(true);
    try {
      const selected = await openDialog({ directory: true, multiple: false });
      if (typeof selected === "string" && selected.length > 0) {
        onPickWorkspace(selected);
      }
    } catch (e) {
      console.error("[ProjectPickerButton] Tauri dialog failed:", e);
    } finally {
      setPickInFlight(false);
    }
  }, [pickInFlight, locked, onPickWorkspace]);

  return (
    <div className="cbtn-project-wrap">
      <button
        className={"cbtn cbtn-project" + (hasWorkspace ? " is-on" : "")}
        onClick={() => {
          void handlePickWorkspace();
        }}
        title={buttonTitle}
        type="button"
        disabled={locked}
      >
        <FolderIcon />
        <span>{buttonText}</span>
      </button>
    </div>
  );
}
