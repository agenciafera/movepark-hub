import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { publicAssetDir, uploadPublicAsset } from "@/lib/storage";

/**
 * Foto do perfil de quem está logado no painel (menu do avatar no topo). Sobe pela Edge
 * `upload-asset` na pasta `avatars/<user_id>` (só a própria pessoa grava nela) e grava em
 * `profiles.avatar_url`, coluna que cada um edita na própria linha (RLS `id = auth.uid()`). Ela
 * aparece no avatar do topo e, na Prospecção, nos cards dos leads da pessoa e no ranking.
 */
export const myPhotoKeys = {
  all: ["my-photo"] as const,
  detail: (userId: string) => [...myPhotoKeys.all, userId] as const,
};

export function useMyPhoto(userId: string | null) {
  return useQuery({
    queryKey: myPhotoKeys.detail(userId ?? ""),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", userId as string)
        .maybeSingle();
      if (error) throw error;
      return data?.avatar_url?.trim() || null;
    },
  });
}

/** Troca a foto (file) ou tira (null). Atualiza o topo, os cards e o ranking na sequência. */
export function useSetMyPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, file }: { userId: string; file: File | null }) => {
      const url = file
        ? await uploadPublicAsset(publicAssetDir.avatar(userId), "foto", file)
        : null;
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", userId);
      if (error) throw error;
      return url;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: myPhotoKeys.all });
      // Cards e ranking da Prospecção mostram a foto do responsável.
      void qc.invalidateQueries({ queryKey: ["business-prospects"] });
    },
  });
}
