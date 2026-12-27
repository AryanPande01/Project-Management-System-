"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/shared/loading";
import { apiPost, apiPatch } from "@/lib/api-client";

const STATUS_OPTIONS = ["PLANNING", "DEVELOPMENT", "DEPLOYED", "MAINTENANCE", "ARCHIVED"];
const COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#ef4444", "#f59e0b", "#10b981", "#06b6d4", "#3b82f6"];

interface ProjectFormValues {
  id?: string;
  name?: string;
  description?: string;
  status?: string;
  techStack?: string[];
  color?: string;
  githubRepoUrl?: string | null;
  frontendUrl?: string | null;
  backendUrl?: string | null;
  documentationUrl?: string | null;
}

/** Create or edit a project. Pass `project` to edit; omit to create. */
export function ProjectFormDialog({
  project,
  trigger,
  onSaved,
}: {
  project?: ProjectFormValues;
  trigger?: React.ReactNode;
  onSaved?: (slug?: string) => void;
}) {
  const isEdit = Boolean(project?.id);
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [color, setColor] = React.useState(project?.color ?? COLORS[0]);
  const [status, setStatus] = React.useState(project?.status ?? "PLANNING");

  const mutation = useMutation({
    mutationFn: (values: any) =>
      isEdit
        ? apiPatch(`/api/projects/${project!.id}`, values)
        : apiPost("/api/projects", values),
    onSuccess: (data: any) => {
      toast.success(isEdit ? "Project updated" : "Project created");
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["project", project?.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setOpen(false);
      onSaved?.(data?.slug);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const techStack = String(form.get("techStack") || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    mutation.mutate({
      name: form.get("name"),
      description: form.get("description"),
      status,
      color,
      techStack,
      githubRepoUrl: form.get("githubRepoUrl") || "",
      frontendUrl: form.get("frontendUrl") || "",
      backendUrl: form.get("backendUrl") || "",
      documentationUrl: form.get("documentationUrl") || "",
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="h-4 w-4" /> New Project
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit project" : "Create a project"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={project?.name} placeholder="MovieVerse" required />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" defaultValue={project?.description} placeholder="A movie recommendation platform…" />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.charAt(0) + s.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Accent color</Label>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {COLORS.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setColor(c)}
                    className="h-6 w-6 rounded-full ring-offset-2 ring-offset-background transition-all"
                    style={{ backgroundColor: c, boxShadow: color === c ? `0 0 0 2px ${c}` : undefined }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="techStack">Tech stack (comma separated)</Label>
              <Input id="techStack" name="techStack" defaultValue={project?.techStack?.join(", ")} placeholder="Next.js, PostgreSQL, Prisma" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="githubRepoUrl">GitHub URL</Label>
              <Input id="githubRepoUrl" name="githubRepoUrl" defaultValue={project?.githubRepoUrl ?? ""} placeholder="https://github.com/…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="frontendUrl">Frontend URL</Label>
              <Input id="frontendUrl" name="frontendUrl" defaultValue={project?.frontendUrl ?? ""} placeholder="https://…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="backendUrl">Backend URL</Label>
              <Input id="backendUrl" name="backendUrl" defaultValue={project?.backendUrl ?? ""} placeholder="https://…/api" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="documentationUrl">Docs URL</Label>
              <Input id="documentationUrl" name="documentationUrl" defaultValue={project?.documentationUrl ?? ""} placeholder="https://…" />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Spinner />}
              {isEdit ? "Save changes" : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
