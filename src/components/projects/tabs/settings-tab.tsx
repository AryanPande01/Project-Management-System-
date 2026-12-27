"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Trash2, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { Spinner } from "@/components/shared/loading";
import { apiDelete } from "@/lib/api-client";

/** Project settings: edit details or delete the project. */
export function SettingsTab({ project }: { project: any }) {
  const router = useRouter();
  const qc = useQueryClient();

  const remove = useMutation({
    mutationFn: () => apiDelete(`/api/projects/${project.id}`),
    onSuccess: () => {
      toast.success("Project deleted");
      qc.invalidateQueries({ queryKey: ["projects"] });
      router.push("/dashboard/projects");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Project details</CardTitle>
          <CardDescription>Edit the name, description, status, stack, and links.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectFormDialog
            project={project}
            trigger={<Button variant="outline"><Pencil className="h-4 w-4" /> Edit project</Button>}
          />
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <AlertTriangle className="h-4 w-4" /> Danger zone
          </CardTitle>
          <CardDescription>Deleting a project removes all its features, issues, services, incidents, and history. This cannot be undone.</CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="destructive"><Trash2 className="h-4 w-4" /> Delete project</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete “{project.name}”?</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                This permanently deletes the project and all associated data.
              </p>
              <DialogFooter>
                <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
                  {remove.isPending && <Spinner />} Delete permanently
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
