import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { Idea, Platform } from "@/lib/types";

export function useSaveIdea(source: {
  type: "comments" | "fresh";
  platform?: Platform | null;
  videoId?: string | null;
}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (idea: Idea) => {
      const { platform: _p, id: _i, ...rest } = idea;
      return api.saveIdea({
        ...rest,
        trendReason: rest.trendReason ?? null,
        source: { ...source, platform: source.platform ?? idea.platform ?? null },
      });
    },
    onSuccess: () => {
      toast.success("Saved to your ideas");
      qc.invalidateQueries({ queryKey: ["saved"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
