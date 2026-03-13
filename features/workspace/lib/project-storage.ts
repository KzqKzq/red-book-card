import type { UIMessage } from "ai";

import type { DeckDraft, Platform, StyleKey } from "@/lib/schemas/deck";

const STORAGE_KEY = "red-book-gen/projects";

export type StoredWorkspaceProject = {
  id: string;
  name: string;
  updatedAt: string;
  createdAt: string;
  platform: Platform;
  style: StyleKey;
  pageCount: number;
  deck: DeckDraft;
  messages: UIMessage[];
};

const isBrowser = () => typeof window !== "undefined";

export const listStoredProjects = (): StoredWorkspaceProject[] => {
  if (!isBrowser()) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as StoredWorkspaceProject[];
    return parsed.sort(
      (left, right) =>
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
    );
  } catch {
    return [];
  }
};

const writeStoredProjects = (projects: StoredWorkspaceProject[]) => {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
};

export const upsertStoredProject = (
  project: StoredWorkspaceProject
): StoredWorkspaceProject[] => {
  const projects = listStoredProjects();
  const existingIndex = projects.findIndex((item) => item.id === project.id);

  if (existingIndex >= 0) {
    projects[existingIndex] = project;
  } else {
    projects.push(project);
  }

  const sorted = projects.sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  );
  writeStoredProjects(sorted);
  return sorted;
};

export const deleteStoredProject = (projectId: string) => {
  const nextProjects = listStoredProjects().filter(
    (project) => project.id !== projectId
  );
  writeStoredProjects(nextProjects);
  return nextProjects;
};
