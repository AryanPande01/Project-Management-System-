"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AiChat } from "@/components/ai/ai-chat";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiPost } from "@/lib/api-client";

/** Escape HTML special characters before any markup is applied. */
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export default function AssistantPage() {
  const weekly = useMutation({
    mutationFn: () => apiPost<{ answer: string }>("/api/ai/weekly-report", {}),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="Ask anything — your projects' real data, or general engineering help"
        actions={
          <Button variant="outline" onClick={() => weekly.mutate()} disabled={weekly.isPending}>
            <FileText className="h-4 w-4" /> Generate Weekly Report
          </Button>
        }
      />

      {weekly.data && (
        <Card>
          <CardContent className="whitespace-pre-wrap p-4 text-sm">
            {weekly.data.answer.split("\n").map((l, i) => (
              <span
                key={i}
                className="block"
                // Escape HTML first, THEN apply the limited **bold** markup, so
                // untrusted AI/commit/issue text can never inject markup.
                dangerouslySetInnerHTML={{
                  __html: escapeHtml(l).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>") || "&nbsp;",
                }}
              />
            ))}
          </CardContent>
        </Card>
      )}

      <AiChat
        endpoint="/api/ai"
        title="Cross-Project Assistant"
        suggestions={[
          "Give me a summary of all my projects",
          "What did I accomplish this week?",
          "Which project needs attention?",
          "Which project is most active?",
          "Explain JWT auth vs sessions",
        ]}
      />
    </div>
  );
}
