CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  bio text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-z0-9_.]{3,30}$'),
  CONSTRAINT profiles_display_name_len CHECK (char_length(display_name) <= 50),
  CONSTRAINT profiles_bio_len CHECK (char_length(bio) <= 160)
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT videos_caption_len CHECK (char_length(caption) <= 300)
);
CREATE INDEX videos_user_id_created_idx ON public.videos (user_id, created_at DESC);
CREATE INDEX videos_created_idx ON public.videos (created_at DESC, id DESC);
GRANT SELECT ON public.videos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT ALL ON public.videos TO service_role;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view videos" ON public.videos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users upload own videos" ON public.videos FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND storage_path LIKE (select auth.uid())::text || '/%');
CREATE POLICY "Users update own videos" ON public.videos FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()) AND storage_path LIKE (select auth.uid())::text || '/%');
CREATE POLICY "Users delete own videos" ON public.videos FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.likes (
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (video_id, user_id)
);
CREATE INDEX likes_user_id_idx ON public.likes (user_id);
GRANT SELECT ON public.likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.likes TO authenticated;
GRANT ALL ON public.likes TO service_role;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view likes" ON public.likes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users add own likes" ON public.likes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users remove own likes" ON public.likes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comments_body_len CHECK (char_length(btrim(body)) BETWEEN 1 AND 500)
);
CREATE INDEX comments_video_id_created_idx ON public.comments (video_id, created_at DESC);
CREATE INDEX comments_user_id_idx ON public.comments (user_id);
GRANT SELECT ON public.comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.comments TO authenticated;
GRANT ALL ON public.comments TO service_role;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view comments" ON public.comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users add own comments" ON public.comments FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own comments" ON public.comments FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base text;
  candidate text;
  n int := 0;
BEGIN
  base := lower(regexp_replace(
    coalesce(nullif(new.raw_user_meta_data->>'username', ''), split_part(coalesce(new.email, ''), '@', 1), ''),
    '[^a-zA-Z0-9_.]', '', 'g'));
  base := left(base, 20);
  IF char_length(base) < 3 THEN
    base := 'user' || base;
  END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = candidate) AND n < 10 LOOP
    n := n + 1;
    candidate := base || floor(random() * 9000 + 1000)::int::text;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = candidate) THEN
    candidate := left(base, 12) || replace(new.id::text, '-', '');
    candidate := left(candidate, 30);
  END IF;
  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (
    new.id,
    candidate,
    left(coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), candidate), 50),
    nullif(new.raw_user_meta_data->>'avatar_url', '')
  );
  RETURN new;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE POLICY "Users upload to own media folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('videos', 'avatars') AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users update own media" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('videos', 'avatars') AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id IN ('videos', 'avatars') AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users delete own media" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('videos', 'avatars') AND (storage.foldername(name))[1] = (select auth.uid())::text);