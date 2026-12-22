<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Media files live in private storage buckets; links for public pages are signed on the server in `src/lib/public-content.server.ts`, and `src/lib/media.ts` signs only the signed-in person's own files. Never build public bucket URLs.
- Public content (feed, profiles, single video, comments) is read only through the server functions in `src/lib/public-content.functions.ts`, which use the admin client and return public fields only; tables and storage allow direct reads of the caller's own rows/files only, so never add `USING (true)` or anon read policies. Session-dependent data (my likes, my profile) loads client-side with `useQuery`.
- `AuthProvider` in `src/hooks/use-auth.tsx` is the only auth-state listener; signed-in-only pages go under `src/routes/_authenticated/`.
- Upload limits and username rules live in `src/lib/video-rules.ts` and must match the bucket limits and database constraints.
- Who may publish new videos is decided by the `uploader` role in `public.user_roles` (checked with `public.has_role` in the INSERT policies of `videos` and of the `videos` bucket); never check it by username or in client code only, because usernames are editable.
