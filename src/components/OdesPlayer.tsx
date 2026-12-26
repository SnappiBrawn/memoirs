import { useEffect, useRef, useState } from 'react';
import { SONGS } from '../data/songs';
import { parseSrt, type LyricCaption } from '../utils/srt';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
}

export function OdesPlayer() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progressPercent, setProgressPercent] = useState(0);
  const [playerStatus, setPlayerStatus] = useState('');
  const [lyrics, setLyrics] = useState<LyricCaption[]>([]);
  const [lyricsStatus, setLyricsStatus] = useState(
    'Choose a song to follow along.',
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);
  const shouldAutoPlayRef = useRef(false);

  const currentSong = SONGS[currentIndex];

  const activeLyricIndex = lyrics.findIndex(
    (caption) => currentTime >= caption.start && currentTime < caption.end,
  );

  useEffect(() => {
    if (activeLyricIndex >= 0 && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeLyricIndex]);

  useEffect(() => {
    let active = true;
    setLyrics([]);
    setLyricsStatus('Loading lyrics…');

    fetch(currentSong.lyrics)
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            `Lyrics request failed with status ${response.status}.`,
          );
        }
        return response.text();
      })
      .then((text) => {
        if (!active) return;
        const parsed = parseSrt(text);
        if (!parsed.length) {
          throw new Error(
            'The lyrics file contains no readable timed captions.',
          );
        }
        setLyrics(parsed);
        setLyricsStatus('Tap a line to jump to that moment.');
      })
      .catch((error) => {
        if (!active) return;
        console.error(`Unable to load lyrics for "${currentSong.name}".`, error);
        setLyricsStatus("Lyrics couldn't be loaded.");
      });

    return () => {
      active = false;
    };
  }, [currentSong]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.src = currentSong.path;
    audio.load();
    setCurrentTime(0);
    setDuration(0);
    setProgressPercent(0);
    setPlayerStatus('');

    if (shouldAutoPlayRef.current) {
      shouldAutoPlayRef.current = false;
      audio.play().catch((error) => {
        if (error?.name === 'AbortError') return;
        console.error(`Unable to start "${currentSong.name}".`, error);
        setPlayerStatus("Playback couldn't be started. Please try again.");
      });
    }
  }, [currentSong]);

  const startPlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlayerStatus('');
    audio.play().catch((error) => {
      if (error?.name === 'AbortError') return;
      console.error(`Unable to start "${currentSong.name}".`, error);
      setPlayerStatus("Playback couldn't be started. Please try again.");
    });
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      startPlayback();
    }
  };

  const selectSong = (index: number, autoPlay: boolean) => {
    if (index === currentIndex) {
      if (autoPlay) startPlayback();
      return;
    }
    shouldAutoPlayRef.current = autoPlay;
    setCurrentIndex(index);
  };

  const handleNext = (autoPlay: boolean) => {
    let nextIndex = (currentIndex + 1) % SONGS.length;
    if (isShuffling && SONGS.length > 1) {
      nextIndex = Math.floor(Math.random() * (SONGS.length - 1));
      if (nextIndex >= currentIndex) nextIndex += 1;
    }
    selectSong(nextIndex, autoPlay);
  };

  const handlePrev = () => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const prevIndex = (currentIndex - 1 + SONGS.length) % SONGS.length;
    selectSong(prevIndex, true);
  };

  const handleSeek = (value: number) => {
    setProgressPercent(value);
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration)) {
      audio.currentTime = (audio.duration * value) / 100;
    }
  };

  const handleLyricClick = (startSeconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = startSeconds;
    setCurrentTime(startSeconds);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setProgressPercent((startSeconds / audio.duration) * 100);
    }
    startPlayback();
  };

  return (
    <main className={`player${isPlaying ? ' playing' : ''}`}>
      <header className="player-heading">
        <div>
          <p className="player-eyebrow">A little collection of songs</p>
          <h1>Odes</h1>
        </div>
        <span className="player-heading-mark" aria-hidden="true">
          <i className="fas fa-heart" />
        </span>
      </header>

      <div className="player-layout">
        <section className="dashboard" aria-label="Music player">
          <div className="album-art">
            <div
              className="cd-thumb"
              role="img"
              aria-label={`${currentSong.name} album cover`}
              style={{ backgroundImage: `url("${currentSong.image}")` }}
            />
            <span className="album-art-label">NOW PLAYING</span>
          </div>
          <div className="track-details">
            <p className="track-artist">SWAROOP</p>
            <h2 className="track-title">{currentSong.name}</h2>
          </div>

          <div className="timeline">
            <input
              id="progress"
              className="progress"
              type="range"
              value={progressPercent}
              step="0.1"
              min="0"
              max="100"
              aria-label="Seek through track"
              style={
                {
                  '--progress-value': `${progressPercent}%`,
                } as React.CSSProperties
              }
              onChange={(event) => handleSeek(Number(event.target.value))}
            />
            <div className="time-labels">
              <time className="current-time">{formatTime(currentTime)}</time>
              <time className="duration">{formatTime(duration)}</time>
            </div>
          </div>

          <div className="control">
            <button
              className={`btn btn-shuffle${isShuffling ? ' active' : ''}`}
              type="button"
              aria-label="Toggle shuffle"
              aria-pressed={isShuffling}
              title="Shuffle"
              onClick={() => setIsShuffling((prev) => !prev)}
            >
              <i className="fas fa-random" />
            </button>
            <button
              className="btn btn-prev"
              type="button"
              aria-label="Previous track"
              title="Previous"
              onClick={handlePrev}
            >
              <i className="fas fa-step-backward" />
            </button>
            <button
              className="btn btn-toggle-play"
              type="button"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              onClick={togglePlay}
            >
              <i className="fas fa-pause icon-pause" />
              <i className="fas fa-play icon-play" />
            </button>
            <button
              className="btn btn-next"
              type="button"
              aria-label="Next track"
              title="Next"
              onClick={() => handleNext(true)}
            >
              <i className="fas fa-step-forward" />
            </button>
            <button
              className={`btn btn-repeat${isRepeating ? ' active' : ''}`}
              type="button"
              aria-label="Toggle repeat current track"
              aria-pressed={isRepeating}
              title="Repeat track"
              onClick={() => setIsRepeating((prev) => !prev)}
            >
              <i className="fas fa-redo-alt" />
            </button>
          </div>
          <p className="player-status" role="status" aria-live="polite">
            {playerStatus}
          </p>
          <audio
            ref={audioRef}
            id="audio"
            preload="metadata"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={() => {
              const audio = audioRef.current;
              if (!audio) return;
              setDuration(audio.duration);
              setPlayerStatus('');
            }}
            onTimeUpdate={() => {
              const audio = audioRef.current;
              if (!audio) return;
              setCurrentTime(audio.currentTime);
              if (Number.isFinite(audio.duration) && audio.duration > 0) {
                setProgressPercent((audio.currentTime / audio.duration) * 100);
              }
            }}
            onError={() => {
              console.error(
                `Unable to load audio for "${currentSong.name}".`,
                audioRef.current?.error,
              );
              setPlayerStatus("This track couldn't be loaded.");
            }}
            onEnded={() => {
              const audio = audioRef.current;
              if (isRepeating && audio) {
                audio.currentTime = 0;
                startPlayback();
              } else {
                handleNext(true);
              }
            }}
          />
        </section>

        <section className="lyrics-panel" aria-label="Follow along lyrics">
          <div className="lyrics-heading">
            <div>
              <h2>Lyrics</h2>
            </div>
            <i className="fas fa-quote-right" aria-hidden="true" />
          </div>
          <p className="lyrics-status" role="status" aria-live="polite">
            {lyricsStatus}
          </p>
          <div className="lyrics-list" aria-live="off">
            {lyrics.map((lyric, index) => {
              const isActive = index === activeLyricIndex;
              return (
                <button
                  key={`${currentSong.name}-${index}-${lyric.start}`}
                  ref={isActive ? activeLyricRef : undefined}
                  type="button"
                  className={`lyric-line${isActive ? ' active' : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => handleLyricClick(lyric.start)}
                >
                  {lyric.text}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <section className="playlist-section" aria-label="Song playlist">
        <div className="playlist-heading">
          <div>
            <p className="player-eyebrow">THE COLLECTION</p>
            <h2>All songs</h2>
          </div>
          <span className="song-count">{SONGS.length} tracks</span>
        </div>
        <div className="playlist">
          {SONGS.map((song, index) => {
            const isActive = index === currentIndex;
            return (
              <button
                key={song.name}
                type="button"
                className={`song${isActive ? ' active' : ''}`}
                aria-current={isActive ? 'true' : 'false'}
                onClick={() => selectSong(index, true)}
              >
                <span
                  className="thumb"
                  style={{ backgroundImage: `url("${song.image}")` }}
                  aria-hidden="true"
                />
                <span className="song-body">
                  <span className="song-title">{song.name}</span>
                  <span className="song-author">{song.singer}</span>
                </span>
                <i
                  className="fas fa-play song-play-icon"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
