DROP POLICY "Anyone can view profiles" ON public.profiles;
DROP POLICY "Anyone can view videos" ON public.videos;
DROP POLICY "Anyone can view likes" ON public.likes;
DROP POLICY "Anyone can view comments" ON public.comments;

REVOKE SELECT ON public.profiles, public.videos, public.likes, public.comments FROM anon;

CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()));
CREATE POLICY "Users view own videos" ON public.videos FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users view own likes" ON public.likes FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users view own comments" ON public.comments FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY "Visitors view published media" ON storage.objects;
DROP POLICY "Members view published and own media" ON storage.objects;
CREATE POLICY "Users view own media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('videos', 'avatars') AND owner_id = (select auth.uid())::text AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP INDEX IF EXISTS public.profiles_avatar_url_idx;