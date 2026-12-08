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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## CivicConnect architecture
- Keep the website on TanStack Start with one file route per page; shared navigation lives in AppShell at the root so public pages have consistent navigation.
- Lovable Auth owns sessions; Lovable Cloud stores data. Lovable Auth ids are stored as text user_id columns compared with auth.uid()::text.
- Roles live in user_roles and are checked with has_role in RLS, SECURITY DEFINER RPCs and server functions; never trust browser input.
- Status changes, voting and suspensions go through SQL RPCs so history, counts and notifications change atomically.
- Report photographs are stored in the owner's Google Drive via the connector gateway; browsers load them only through /api/public/photos/$id, which serves files referenced by non-rejected reports.
- Public data loads through TanStack Query; signed-in data uses requireSupabaseAuth server functions called from components. Never show mock reports or statistics.
- Semantic Liquid Glass tokens live in styles.css; browser-only maps dynamically import Leaflet and use its native wheel/pinch handling.
