import React, { useMemo, useState } from 'react';
import { CheckSquare, ChevronDown, ChevronRight, FileText, Folder, FolderOpen, Search, Square, X } from 'lucide-react';
import { clsx } from 'clsx';

type SourceType = 'github' | 'local';

type TreeNode = {
  name: string;
  path: string;
  kind: 'dir' | 'file';
  children: TreeNode[];
};

interface FileScopePickerProps {
  source: string;
  sourceType: SourceType;
  files: string[];
  maxFiles: number;
  theme: 'light' | 'dark';
  onClose: () => void;
  onConfirm: (files: string[]) => void;
}

function buildFileTree(paths: string[]): TreeNode[] {
  type InternalNode = TreeNode & { childMap: Map<string, InternalNode> };
  const root: InternalNode = { name: '', path: '', kind: 'dir', children: [], childMap: new Map() };

  for (const rawPath of paths) {
    const cleanPath = rawPath.trim();
    if (!cleanPath) continue;
    const parts = cleanPath.split('/').filter(Boolean);
    let current = root;
    let currentPath = '';

    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLeaf = i === parts.length - 1;
      let next = current.childMap.get(part);
      if (!next) {
        next = {
          name: part,
          path: currentPath,
          kind: isLeaf ? 'file' : 'dir',
          children: [],
          childMap: new Map(),
        };
        current.childMap.set(part, next);
        current.children.push(next);
      }
      current = next;
    }
  }

  const sortTree = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((node) => sortTree(node.children));
  };

  sortTree(root.children);
  return root.children;
}

function countFiles(node: TreeNode): number {
  if (node.kind === 'file') return 1;
  return node.children.reduce((sum, child) => sum + countFiles(child), 0);
}

export function FileScopePicker({
  source,
  sourceType,
  files,
  maxFiles,
  theme,
  onClose,
  onConfirm,
}: FileScopePickerProps) {
  const isDark = theme === 'dark';
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter((file) => file.toLowerCase().includes(q));
  }, [files, query]);

  const tree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles]);
  const selectedFiles = useMemo(() => Array.from(selected), [selected]);
  const selectedCount = selectedFiles.length;
  const isOverLimit = selectedCount > maxFiles;

  const toggleFile = (path: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleFolder = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const selectVisibleFiles = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const file of filteredFiles) {
        if (next.size >= maxFiles) break;
        next.add(file);
      }
      return next;
    });
  };

  const renderNode = (node: TreeNode, depth = 0): React.ReactNode => {
    const isDir = node.kind === 'dir';
    const isOpen = query.trim() ? true : expanded.has(node.path);
    const isChecked = selected.has(node.path);

    return (
      <div key={node.path}>
        <button
          type="button"
          onClick={() => {
            if (isDir) toggleFolder(node.path);
            else toggleFile(node.path);
          }}
          className={clsx(
            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
            isDark
              ? 'text-stone-300 hover:bg-stone-700/70'
              : 'text-stone-700 hover:bg-stone-100'
          )}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          {isDir ? (
            <>
              {isOpen ? <ChevronDown size={13} className="shrink-0 text-stone-500" /> : <ChevronRight size={13} className="shrink-0 text-stone-500" />}
              {isOpen ? <FolderOpen size={14} className="shrink-0 text-amber-500" /> : <Folder size={14} className="shrink-0 text-amber-500" />}
              <span className="truncate">{node.name}</span>
              <span className={clsx('ml-auto tabular-nums', isDark ? 'text-stone-500' : 'text-stone-400')}>{countFiles(node)}</span>
            </>
          ) : (
            <>
              {isChecked ? <CheckSquare size={14} className="shrink-0 text-amber-500" /> : <Square size={14} className="shrink-0 text-stone-500" />}
              <FileText size={14} className={clsx('shrink-0', isDark ? 'text-stone-500' : 'text-stone-400')} />
              <span className="truncate" title={node.path}>{node.name}</span>
            </>
          )}
        </button>
        {isDir && isOpen && node.children.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div
      className={clsx(
        'fixed inset-0 z-[70] flex items-center justify-center p-4',
        isDark ? 'bg-black/70' : 'bg-stone-900/45'
      )}
      onClick={onClose}
    >
      <div
        className={clsx(
          'flex h-[min(86vh,760px)] w-[min(880px,94vw)] flex-col overflow-hidden rounded-xl border shadow-2xl',
          isDark ? 'border-stone-600 bg-stone-800 shadow-black/60' : 'border-stone-200 bg-white shadow-stone-400/30'
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={clsx('flex shrink-0 items-center justify-between border-b px-5 py-4', isDark ? 'border-stone-700' : 'border-stone-200')}>
          <div className="min-w-0">
            <div className={clsx('text-sm font-semibold', isDark ? 'text-stone-100' : 'text-stone-800')}>选择要分析的文件</div>
            <div className={clsx('mt-1 flex min-w-0 items-center gap-2 text-xs', isDark ? 'text-stone-400' : 'text-stone-500')}>
              <span className="shrink-0">{sourceType === 'github' ? 'GitHub' : '本地'}</span>
              <span className="truncate font-mono" title={source}>{source}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={clsx(
              'rounded-lg p-1.5 transition-colors',
              isDark ? 'text-stone-400 hover:bg-stone-700 hover:text-stone-200' : 'text-stone-400 hover:bg-stone-100 hover:text-stone-600'
            )}
            title="关闭"
          >
            <X size={16} />
          </button>
        </div>

        <div className={clsx('shrink-0 border-b px-5 py-3', isDark ? 'border-stone-700' : 'border-stone-200')}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search size={15} className={clsx('absolute left-3 top-1/2 -translate-y-1/2', isDark ? 'text-stone-500' : 'text-stone-400')} />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="按路径搜索文件"
                className={clsx(
                  'w-full rounded-lg border py-2 pl-9 pr-3 text-xs outline-none transition-colors focus:ring-1',
                  isDark
                    ? 'border-stone-600 bg-stone-900 text-stone-200 placeholder:text-stone-500 focus:border-amber-500/50 focus:ring-amber-500/30'
                    : 'border-stone-200 bg-white text-stone-700 placeholder:text-stone-400 focus:border-amber-400 focus:ring-amber-200'
                )}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectVisibleFiles}
                disabled={!filteredFiles.length || selectedCount >= maxFiles}
                className={clsx(
                  'rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                  isDark ? 'border-stone-600 text-stone-300 hover:bg-stone-700' : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                )}
              >
                选择当前结果
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                disabled={selectedCount === 0}
                className={clsx(
                  'rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                  isDark ? 'border-stone-600 text-stone-300 hover:bg-stone-700' : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                )}
              >
                清空
              </button>
            </div>
          </div>
          <div className={clsx('mt-2 flex items-center justify-between text-[11px]', isDark ? 'text-stone-400' : 'text-stone-500')}>
            <span>当前显示 {filteredFiles.length} / {files.length} 个文件</span>
            <span className={isOverLimit ? 'text-rose-400' : ''}>已选择 {selectedCount} / {maxFiles}</span>
          </div>
        </div>

        <div className={clsx('min-h-0 flex-1 overflow-auto p-3 scrollbar-custom', isDark ? 'bg-stone-900/30' : 'bg-stone-50/70')}>
          {tree.length > 0 ? tree.map((node) => renderNode(node)) : (
            <div className={clsx('px-3 py-8 text-center text-xs', isDark ? 'text-stone-500' : 'text-stone-400')}>没有匹配的文件</div>
          )}
        </div>

        <div className={clsx('flex shrink-0 items-center justify-end gap-3 border-t px-5 py-4', isDark ? 'border-stone-700' : 'border-stone-200')}>
          <button
            type="button"
            onClick={onClose}
            className={clsx(
              'rounded-lg border px-4 py-2 text-xs font-medium transition-colors',
              isDark ? 'border-stone-600 text-stone-300 hover:bg-stone-700' : 'border-stone-200 text-stone-600 hover:bg-stone-50'
            )}
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(selectedFiles)}
            disabled={selectedCount === 0 || isOverLimit}
            className="rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-2 text-xs font-medium text-white shadow-sm shadow-amber-900/20 transition-all hover:from-amber-500 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            分析选中文件
          </button>
        </div>
      </div>
    </div>
  );
}
