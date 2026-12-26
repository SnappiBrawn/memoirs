export interface Song {
  name: string;
  singer: string;
  path: string;
  image: string;
  lyrics: string;
}

const baseUrl = import.meta.env.BASE_URL;

export const SONGS: Song[] = [
  {
    name: 'Forgot to Write the Song',
    singer: 'Swaroop',
    path: `${baseUrl}tracks/Forgot to Write the Song.mp3`,
    image: `${baseUrl}images/Forgotten Cover.png`,
    lyrics: `${baseUrl}lyrics/Forgot to Write the Song.srt`,
  },
  {
    name: "You're Not Paramount",
    singer: 'Swaroop',
    path: `${baseUrl}tracks/You're Not Paramount.mp3`,
    image: `${baseUrl}images/Paramount Cover.png`,
    lyrics: `${baseUrl}lyrics/You're Not Paramount.srt`,
  },
  {
    name: 'Moonlight',
    singer: 'Swaroop',
    path: `${baseUrl}tracks/Moonlight.mp3`,
    image: `${baseUrl}images/Moonlight Cover.jpg`,
    lyrics: `${baseUrl}lyrics/Moonlight.srt`,
  },
  {
    name: "Love's Our Mistake",
    singer: 'Swaroop',
    path: `${baseUrl}tracks/Love's Our Mistake.mp3`,
    image: `${baseUrl}images/Mistake Cover.jpg`,
    lyrics: `${baseUrl}lyrics/Love's Our Mistake.srt`,
  },
];
