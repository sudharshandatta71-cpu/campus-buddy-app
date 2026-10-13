import { getApiUserId } from "@/lib/auth";

export type VideoResult = {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  views: number;
  likes: number;
  url: string;
};

/** Most-viewed tutorials for a topic (needs YOUTUBE_API_KEY; otherwise the UI links to YouTube search). */
export async function GET(request: Request) {
  if (!(await getApiUserId())) return Response.json({ error: "Please sign in." }, { status: 401 });

  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 200);
  if (!q) return Response.json({ videos: [] });

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ videos: [], configured: false });

  try {
    const search = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&relevanceLanguage=en&videoEmbeddable=true&q=${encodeURIComponent(q)}&key=${key}`,
      { next: { revalidate: 86_400 } },
    );
    if (!search.ok) return Response.json({ videos: [], configured: true });
    const items = ((await search.json()).items ?? []) as { id: { videoId: string } }[];
    const ids = items.map((i) => i.id.videoId).join(",");
    if (!ids) return Response.json({ videos: [], configured: true });

    const details = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids}&key=${key}`,
      { next: { revalidate: 86_400 } },
    );
    type V = { id: string; snippet: { title: string; channelTitle: string; thumbnails: { medium?: { url: string } } }; statistics: { viewCount?: string; likeCount?: string } };
    const videos: VideoResult[] = (((await details.json()).items ?? []) as V[])
      .map((v) => ({
        id: v.id,
        title: v.snippet.title,
        channel: v.snippet.channelTitle,
        thumbnail: v.snippet.thumbnails.medium?.url ?? `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
        views: Number(v.statistics.viewCount ?? 0),
        likes: Number(v.statistics.likeCount ?? 0),
        url: `https://www.youtube.com/watch?v=${v.id}`,
      }))
      // Relevant results, ranked by popularity (views, then likes).
      .sort((a, b) => b.views - a.views || b.likes - a.likes)
      .slice(0, 4);
    return Response.json({ videos, configured: true });
  } catch {
    return Response.json({ videos: [], configured: true });
  }
}
