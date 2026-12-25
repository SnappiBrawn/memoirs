const $ = document.querySelector.bind(document);

const player = $(".player");
const heading = $(".track-title");
const cdThumb = $(".cd-thumb");
const audio = $("#audio");
const playBtn = $(".btn-toggle-play");
const progress = $("#progress");
const currentTimeLabel = $(".current-time");
const durationLabel = $(".duration");
const prevBtn = $(".btn-prev");
const nextBtn = $(".btn-next");
const shuffleBtn = $(".btn-shuffle");
const repeatBtn = $(".btn-repeat");
const playerStatus = $(".player-status");
const lyricsStatus = $(".lyrics-status");
const lyricsList = $(".lyrics-list");
const playlist = $(".playlist");

const app = {
  currentIndex: 0,
  isPlaying: false,
  isShuffling: false,
  isRepeating: false,
  lyricsRequest: 0,
  songs: [
    {
      name: "Forgot to Write the Song",
      singer: "Swaroop",
      path: "./tracks/Forgot to Write the Song.mp3",
      image: "./images/Forgotten Cover.png",
      lyrics: "./lyrics/Forgot to Write the Song.srt",
    },
    {
      name: "You're Not Paramount",
      singer: "Swaroop",
      path: "./tracks/You're Not Paramount.mp3",
      image: "./images/Paramount Cover.png",
      lyrics: "./lyrics/You're Not Paramount.srt",
    },
    {
      name: "Moonlight",
      singer: "Swaroop",
      path: "./tracks/Moonlight.mp3",
      image: "./images/Moonlight Cover.jpg",
      lyrics: "./lyrics/Moonlight.srt",
    },
    {
      name: "Love's Our Mistake",
      singer: "Swaroop",
      path: "./tracks/Love's Our Mistake.mp3",
      image: "./images/Mistake Cover.jpg",
      lyrics: "./lyrics/Love's Our Mistake.srt",
    }
  ],

  render: function () {
    playlist.replaceChildren();
    this.songs.forEach((song, index) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = `song${index === this.currentIndex ? " active" : ""}`;
      item.dataset.index = index;
      item.setAttribute("aria-current", index === this.currentIndex ? "true" : "false");

      const thumb = document.createElement("span");
      thumb.className = "thumb";
      thumb.style.backgroundImage = `url("${song.image}")`;
      thumb.setAttribute("aria-hidden", "true");

      const body = document.createElement("span");
      body.className = "song-body";
      const title = document.createElement("span");
      title.className = "song-title";
      title.textContent = song.name;
      const author = document.createElement("span");
      author.className = "song-author";
      author.textContent = song.singer;
      body.append(title, author);

      const icon = document.createElement("i");
      icon.className = "fas fa-play song-play-icon";
      icon.setAttribute("aria-hidden", "true");
      item.append(thumb, body, icon);
      playlist.append(item);
    });
    $(".song-count").textContent = `${this.songs.length} tracks`;
  },

  handleEvents: function () {
    playBtn.addEventListener("click", () => {
      if (this.isPlaying) {
        audio.pause();
      } else {
        this.play();
      }
    });

    audio.addEventListener("play", () => {
      this.isPlaying = true;
      player.classList.add("playing");
      playBtn.setAttribute("aria-label", "Pause");
    });

    audio.addEventListener("pause", () => {
      this.isPlaying = false;
      player.classList.remove("playing");
      playBtn.setAttribute("aria-label", "Play");
    });

    audio.addEventListener("timeupdate", () => this.updatePlaybackPosition());
    audio.addEventListener("loadedmetadata", () => {
      durationLabel.textContent = this.formatTime(audio.duration);
      playerStatus.textContent = "";
    });
    audio.addEventListener("error", () => {
      const error = audio.error;
      console.error(`Unable to load audio for "${this.currentSong.name}".`, error);
      playerStatus.textContent = "This track couldn't be loaded.";
    });
    audio.addEventListener("ended", () => {
      if (this.isRepeating) {
        audio.currentTime = 0;
        this.play();
      } else {
        this.nextSong();
        this.play();
      }
    });

    progress.addEventListener("input", () => {
      progress.style.setProperty("--progress-value", `${progress.value}%`);
    });
    progress.addEventListener("change", () => {
      if (Number.isFinite(audio.duration)) {
        audio.currentTime = (audio.duration * Number(progress.value)) / 100;
      }
    });

    nextBtn.addEventListener("click", () => this.nextSong(true));
    prevBtn.addEventListener("click", () => this.prevSong());
    shuffleBtn.addEventListener("click", () => {
      this.isShuffling = !this.isShuffling;
      shuffleBtn.classList.toggle("active", this.isShuffling);
      shuffleBtn.setAttribute("aria-pressed", String(this.isShuffling));
    });
    repeatBtn.addEventListener("click", () => {
      this.isRepeating = !this.isRepeating;
      repeatBtn.classList.toggle("active", this.isRepeating);
      repeatBtn.setAttribute("aria-pressed", String(this.isRepeating));
    });

    playlist.addEventListener("click", (event) => {
      const songNode = event.target.closest(".song");
      if (!songNode) return;
      this.currentIndex = Number(songNode.dataset.index);
      this.loadCurrentSong();
      this.play();
      this.render();
    });

    lyricsList.addEventListener("click", (event) => {
      const line = event.target.closest(".lyric-line");
      if (!line) return;
      audio.currentTime = Number(line.dataset.start);
      this.updatePlaybackPosition();
      this.play();
    });
  },

  get currentSong() {
    return this.songs[this.currentIndex];
  },

  play: function () {
    const song = this.currentSong;
    playerStatus.textContent = "";
    audio.play().catch((error) => {
      if (song !== this.currentSong || error.name === "AbortError") return;
      console.error(`Unable to start "${song.name}".`, error);
      playerStatus.textContent = "Playback couldn't be started. Please try again.";
    });
  },

  formatTime: function (seconds) {
    if (!Number.isFinite(seconds)) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
  },

  updatePlaybackPosition: function () {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      const percent = (audio.currentTime / audio.duration) * 100;
      progress.value = percent;
      progress.style.setProperty("--progress-value", `${percent}%`);
    }
    currentTimeLabel.textContent = this.formatTime(audio.currentTime);
    this.updateActiveLyric();
  },

  parseSrt: function (contents) {
    const timestamp = /^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})$/;
    const toSeconds = (hours, minutes, seconds, milliseconds) =>
      Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(milliseconds) / 1000;

    return contents.replace(/^\uFEFF/, "").split(/\r?\n\s*\r?\n/).flatMap((block) => {
      const lines = block.trim().split(/\r?\n/);
      const timeLineIndex = lines.findIndex((line) => timestamp.test(line.trim()));
      if (timeLineIndex < 0) return [];

      const match = lines[timeLineIndex].trim().match(timestamp);
      const text = lines.slice(timeLineIndex + 1).join(" ").trim();
      if (!match || !text) return [];
      return [{
        start: toSeconds(match[1], match[2], match[3], match[4]),
        end: toSeconds(match[5], match[6], match[7], match[8]),
        text,
      }];
    });
  },

  loadLyrics: async function (song) {
    const request = ++this.lyricsRequest;
    lyricsList.replaceChildren();
    lyricsStatus.textContent = "Loading lyrics…";

    try {
      const response = await fetch(song.lyrics);
      if (!response.ok) {
        throw new Error(`Lyrics request failed with status ${response.status}.`);
      }
      const lyrics = this.parseSrt(await response.text());
      if (!lyrics.length) {
        throw new Error("The lyrics file contains no readable timed captions.");
      }
      if (request !== this.lyricsRequest) return;

      song.captions = lyrics;
      lyrics.forEach((lyric, index) => {
        const line = document.createElement("button");
        line.type = "button";
        line.className = "lyric-line";
        line.dataset.index = index;
        line.dataset.start = lyric.start;
        line.dataset.end = lyric.end;
        line.textContent = lyric.text;
        lyricsList.append(line);
      });
      lyricsStatus.textContent = "Tap a line to jump to that moment.";
      this.updateActiveLyric();
    } catch (error) {
      if (request !== this.lyricsRequest) return;
      console.error(`Unable to load lyrics for "${song.name}".`, error);
      lyricsStatus.textContent = "Lyrics couldn't be loaded.";
    }
  },

  updateActiveLyric: function () {
    const activeLine = this.currentSong.captions
      ? this.currentSong.captions.findIndex((caption) =>
          audio.currentTime >= caption.start && audio.currentTime < caption.end)
      : -1;
    if (activeLine === this.activeLyricIndex) return;

    const previous = lyricsList.querySelector(".lyric-line.active");
    if (previous) {
      previous.classList.remove("active");
      previous.removeAttribute("aria-current");
    }
    this.activeLyricIndex = activeLine;
    if (activeLine >= 0) {
      const current = lyricsList.children[activeLine];
      current.classList.add("active");
      current.setAttribute("aria-current", "true");
      current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  },

  loadCurrentSong: function () {
    heading.textContent = this.currentSong.name;
    cdThumb.style.backgroundImage = `url("${this.currentSong.image}")`;
    cdThumb.setAttribute("aria-label", `${this.currentSong.name} album cover`);
    audio.src = this.currentSong.path;
    audio.load();
    progress.value = 0;
    progress.style.setProperty("--progress-value", "0%");
    currentTimeLabel.textContent = "0:00";
    durationLabel.textContent = "0:00";
    playerStatus.textContent = "";
    this.currentSong.captions = null;
    this.activeLyricIndex = -1;
    this.loadLyrics(this.currentSong);
  },

  changeSong: function (index, shouldPlay) {
    this.currentIndex = index;
    this.loadCurrentSong();
    this.render();
    if (shouldPlay) this.play();
  },

  nextSong: function (shouldPlay) {
    let nextIndex = (this.currentIndex + 1) % this.songs.length;
    if (this.isShuffling && this.songs.length > 1) {
      nextIndex = Math.floor(Math.random() * (this.songs.length - 1));
      if (nextIndex >= this.currentIndex) nextIndex += 1;
    }
    this.changeSong(nextIndex, shouldPlay);
  },

  prevSong: function () {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const previousIndex = (this.currentIndex - 1 + this.songs.length) % this.songs.length;
    this.changeSong(previousIndex, true);
  },

  start: function () {
    this.handleEvents();
    this.loadCurrentSong();
    this.render();
  },
};

app.start();
