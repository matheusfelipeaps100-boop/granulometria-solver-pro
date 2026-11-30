import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import type { TraceValues } from "@/lib/trace-catalog";

export interface ProductTrace extends TraceValues {
  id: string;
  organization_id: string;
  product_id: string;
  versao: number;
  vigente: boolean;
  data_vigencia: string; // YYYY-MM-DD
  origem_analysis_id: string | null;
  created_by: string | null;
  created_at: string;
}

export type NewProductTrace = TraceValues & {
  product_id: string;
  data_vigencia: string;
  origem_analysis_id?: string | null;
};

export function useProductTraces() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const orgId = profile?.organization_id;
  const queryKey = ["product_traces", orgId];

  const { data: traces = [], isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_traces")
        .select("*")
        .eq("organization_id", orgId)
        .order("versao", { ascending: false });

      if (error) throw error;
      return data as ProductTrace[];
    },
    enabled: !!orgId,
  });

  const createMutation = useMutation({
    mutationFn: async (trace: NewProductTrace) => {
      // versao e vigente são definidos pelo trigger do banco
      const { data, error } = await supabase
        .from("product_traces")
        .insert([{ ...trace, organization_id: orgId, created_by: profile?.id }])
        .select()
        .single();

      if (error) throw error;
      return data as ProductTrace;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("product_traces").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return {
    traces,
    isLoading,
    error,
    createTrace: createMutation.mutateAsync,
    deleteTrace: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
