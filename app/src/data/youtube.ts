export const CHANNEL = 'lh_cymru';
export const CHANNEL_URL = `https://www.youtube.com/@${CHANNEL}`;
export interface Video { id: string; title: string; thumb: string; published: string; length: number | null; state: 'live' | 'upcoming' | 'done' }
interface Item { id: string; snippet?: { title?: string; publishedAt?: string; liveBroadcastContent?: string; thumbnails?: Record<string, { url?: string }> }; contentDetails?: { duration?: string; videoId?: string; relatedPlaylists?: { uploads?: string } } }

const API = 'https://www.googleapis.com/youtube/v3';
export const seconds = (iso: string | undefined) => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? '');
  const s = m ? (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0) : 0;
  return s || null;
};
async function ask(path: string): Promise<Item[]> {
  const r = await fetch(`${API}/${path}&key=${__YOUTUBE_KEY__}`);
  if (!r.ok) throw new Error(`YouTube answered ${r.status}`);
  return ((await r.json()) as { items?: Item[] }).items ?? [];
}
export async function loadVideos(): Promise<Video[]> {
  if (!__YOUTUBE_KEY__) throw new Error('No YouTube key');
  const uploads = (await ask(`channels?part=contentDetails&forHandle=@${CHANNEL}`))[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) return [];
  const ids = (await ask(`playlistItems?part=contentDetails&maxResults=9&playlistId=${uploads}`)).flatMap((i) => i.contentDetails?.videoId ?? []);
  if (!ids.length) return [];
  return (await ask(`videos?part=snippet,contentDetails&id=${ids.join(',')}`)).map((v) => {
    const t = v.snippet?.thumbnails ?? {};
    const live = v.snippet?.liveBroadcastContent;
    return { id: v.id, title: v.snippet?.title ?? 'Video', thumb: (t.medium ?? t.high ?? t.default)?.url ?? '', published: v.snippet?.publishedAt ?? '', length: seconds(v.contentDetails?.duration), state: live === 'live' ? 'live' : live === 'upcoming' ? 'upcoming' : 'done' };
  });
}
