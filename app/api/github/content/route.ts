import { NextResponse } from "next/server";
import { buildGithubHeaders, githubApi, parseGithubUrl } from "@/lib/github";

export const runtime = "nodejs";

type GithubContentFileRef = {
  path: string;
  sha?: string;
};

function normalizeFileRequests(paths: unknown, files: unknown): GithubContentFileRef[] {
  const merged = new Map<string, GithubContentFileRef>();

  if (Array.isArray(paths)) {
    for (const rawPath of paths) {
      const path = String(rawPath || "").trim();
      if (!path) continue;
      merged.set(path, { path });
    }
  }

  if (Array.isArray(files)) {
    for (const rawFile of files) {
      const path = String((rawFile as any)?.path || "").trim();
      if (!path) continue;
      const sha = String((rawFile as any)?.sha || "").trim();
      const prev = merged.get(path);
      merged.set(path, {
        path,
        sha: sha || prev?.sha,
      });
    }
  }

  return Array.from(merged.values());
}

function decodeGithubBase64Text(content: string) {
  const buffer = Buffer.from(String(content || "").replace(/\s+/g, ""), "base64");
  if (buffer.includes(0)) {
    throw new Error("File appears to be binary and cannot be analyzed as text");
  }
  return buffer.toString("utf-8");
}

function formatGithubFetchError(error: any) {
  const status = error?.response?.status;
  const message =
    error?.response?.data?.message ||
    error?.message ||
    "Failed to fetch file";

  if (status === 404) return "404: File not found";
  if (status === 403 && /rate limit/i.test(String(message))) {
    return `403: ${message}`;
  }
  if (status === 429) return `429: ${message}`;
  return status ? `${status}: ${message}` : String(message);
}

export async function POST(request: Request) {
  const { url, paths, files, token } = await request.json();
  const repoInfo = parseGithubUrl(url);
  const requestedFiles = normalizeFileRequests(paths, files);

  if (!repoInfo || requestedFiles.length === 0) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const headers = buildGithubHeaders(token);
    const contents: Record<string, string> = {};
    const errors: Record<string, string> = {};
    const fetchBlobContent = async (sha: string) => {
      const response = await githubApi.get(
        `/repos/${repoInfo.owner}/${repoInfo.repo}/git/blobs/${encodeURIComponent(sha)}`,
        { headers },
      );

      if (!response.data?.content || response.data.encoding !== "base64") {
        throw new Error("GitHub blob API did not return decodable content");
      }

      return decodeGithubBase64Text(response.data.content);
    };

    const fetchContentByPath = async (filePath: string) => {
      const encodedPath = String(filePath)
        .split("/")
        .map((part) => encodeURIComponent(part))
        .join("/");
      const response = await githubApi.get(
        `/repos/${repoInfo.owner}/${repoInfo.repo}/contents/${encodedPath}`,
        { headers },
      );
      const data = response.data;

      if (Array.isArray(data) || data?.type === "dir") {
        throw new Error("Path points to a directory, not a file");
      }

      if (data?.type && data.type !== "file" && data.type !== "symlink") {
        throw new Error(`Path is not a regular file (type: ${String(data.type)})`);
      }

      if (typeof data?.size === "number" && data.size > 100_000_000) {
        throw new Error(`File exceeds GitHub API size limit (${data.size} bytes)`);
      }

      if (data?.content && data.encoding === "base64") {
        return decodeGithubBase64Text(data.content);
      }

      const sha = String(data?.sha || "").trim();
      if (sha) {
        return fetchBlobContent(sha);
      }

      throw new Error("GitHub did not return file content");
    };

    await Promise.all(
      requestedFiles.map(async ({ path: filePath, sha }) => {
        try {
          if (sha) {
            try {
              contents[filePath] = await fetchBlobContent(sha);
              return;
            } catch {
              // Fall through to path lookup to recover from stale or missing blob refs.
            }
          }

          contents[filePath] = await fetchContentByPath(filePath);
        } catch (error) {
          console.error(`Failed to fetch ${filePath}`, error);
          contents[filePath] = "";
          errors[filePath] = formatGithubFetchError(error);
        }
      }),
    );

    return NextResponse.json({ contents, errors });
  } catch (error: any) {
    const status = error.response?.status || 500;
    const message = error.response?.data?.message || error.message;
    return NextResponse.json({ error: message }, { status });
  }
}
