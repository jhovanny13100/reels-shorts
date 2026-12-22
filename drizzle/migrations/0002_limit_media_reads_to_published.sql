CREATE INDEX IF NOT EXISTS videos_storage_path_idx ON public.videos (storage_path);
CREATE INDEX IF NOT EXISTS profiles_avatar_url_idx ON public.profiles (avatar_url) WHERE avatar_url IS NOT NULL;

DROP POLICY "Anyone can view published media" ON storage.objects;

CREATE POLICY "Visitors view published media" ON storage.objects FOR SELECT TO anon
  USING (
    (bucket_id = 'videos' AND EXISTS (SELECT 1 FROM public.videos v WHERE v.storage_path = name))
    OR (bucket_id = 'avatars' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.avatar_url = name))
  );

CREATE POLICY "Members view published and own media" ON storage.objects FOR SELECT TO authenticated
  USING (
    (bucket_id = 'videos' AND EXISTS (SELECT 1 FROM public.videos v WHERE v.storage_path = name))
    OR (bucket_id = 'avatars' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.avatar_url = name))
    OR (bucket_id IN ('videos', 'avatars') AND (storage.foldername(name))[1] = (select auth.uid())::text)
  );