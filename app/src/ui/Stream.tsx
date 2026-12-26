import { useEffect, useState } from 'react';
import { CHANNEL_URL, loadVideos, type Video } from '../data/youtube';
import { shortDay } from '../lib/dates';
import { clock } from '../lib/format';

/** Live race stream and recent videos. Looks for a live stream every five minutes. */
export function Stream({ active, today }: { active: boolean; today: string }) {
  const [videos, set] = useState<Video[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, play] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    const load = () => loadVideos().then((v) => { set(v); setFailed(false); }, () => setFailed(true));
    void load();
    const t = setInterval(() => { if (!document.hidden) void load(); }, 3e5);
    return () => clearInterval(t);
  }, [active]);
  const link = <a href={CHANNEL_URL} target="_blank" rel="noreferrer">your YouTube channel</a>;
  if (failed && !videos) return <p className="quiet">YouTube could not be reached. Try {link}.</p>;
  if (!videos) return <p className="quiet">Looking for videos.</p>;
  const live = videos.find((v) => v.state === 'live');
  const show = playing ?? live?.id ?? null;
  return (
    <>
      {show && <div className="player"><iframe src={`https://www.youtube-nocookie.com/embed/${show}`} title={videos.find((v) => v.id === show)?.title ?? 'Race video'} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen /></div>}
      <p className="foot">{live ? 'You’re live now.' : 'No live stream right now. It appears here when you go live.'}</p>
      {videos.length ? <div className="videos" data-noswipe>{videos.map((v) => (
        <button key={v.id} onClick={() => play(v.id)} aria-label={`Play ${v.title}`}>
          <img src={v.thumb} alt="" loading="lazy" width="320" height="180" /><b>{v.title}</b><span>{v.state === 'live' ? 'Live now' : v.published ? shortDay(v.published.slice(0, 10), today) : ''}{v.length ? `, ${clock(v.length)}` : ''}</span>
        </button>))}</div> : <p className="quiet">No videos on {link} yet.</p>}
    </>
  );
}
