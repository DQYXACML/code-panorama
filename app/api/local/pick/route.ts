import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const PICKER_TIMEOUT_MS = 5 * 60 * 1000;

export const runtime = "nodejs";

async function pickMacDirectory() {
  const script = 'POSIX path of (choose folder with prompt "请选择要分析的本地项目目录")';
  const { stdout } = await execFileAsync("osascript", ["-e", script], {
    timeout: PICKER_TIMEOUT_MS,
  });
  return String(stdout || "").trim();
}

async function pickWindowsDirectory() {
  const script = [
    "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
    "$OutputEncoding = [System.Text.Encoding]::UTF8",
    "Add-Type -AssemblyName System.Windows.Forms",
    "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog",
    '$dialog.Description = "请选择要分析的本地项目目录"',
    "$dialog.ShowNewFolderButton = $false",
    "$result = $dialog.ShowDialog()",
    "if ($result -eq [System.Windows.Forms.DialogResult]::OK) {",
    "  Write-Output $dialog.SelectedPath",
    "}",
  ].join("\n");

  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-STA", "-Command", script],
    {
      encoding: "utf8",
      timeout: PICKER_TIMEOUT_MS,
    },
  );

  return String(stdout || "").trim();
}

export async function POST() {
  if (process.platform !== "darwin" && process.platform !== "win32") {
    return NextResponse.json(
      { error: "当前系统不支持目录选择器，请手动输入绝对路径" },
      { status: 400 },
    );
  }

  try {
    const selectedPath = process.platform === "darwin"
      ? await pickMacDirectory()
      : await pickWindowsDirectory();

    if (!selectedPath) {
      return NextResponse.json({ error: "用户取消选择" }, { status: 400 });
    }
    return NextResponse.json({ path: selectedPath });
  } catch (error: any) {
    const message = String(error?.message || "");
    if (message.includes("User canceled")) {
      return NextResponse.json({ error: "用户取消选择" }, { status: 400 });
    }
    if (error?.code === "ETIMEDOUT") {
      return NextResponse.json(
        { error: "目录选择超时，请手动输入绝对路径" },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: "目录选择失败，请确认当前会话允许打开系统目录选择器，或手动输入绝对路径" },
      { status: 500 },
    );
  }
}

